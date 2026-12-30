/**
 * Runs the test written down in docs/imf-combination-protocol.md. Offline: reads World Bank API JSON files and
 * DBnomics WEO editions from a data directory, writes a markdown report.
 *
 * Usage: npx tsx scripts/backtest-imf.ts <data-dir> <out.md>
 *   <data-dir> holds <indicator>.json (World Bank API v2, country/all, per_page=20000, date=1960:2025) and
 *   <year>-<04|10>-<subject>.json (DBnomics v22, IMF/WEO:<year>-<month>, dimension weo-subject, observations=1).
 */
import fs from 'node:fs'
import { dieboldMariano, type Pt } from '../src/utils/econAnalysis'
import { headlineForecast } from '../src/utils/forecastPolicy'

const [DATA, OUT] = process.argv.slice(2)
if (!DATA || !OUT) throw new Error('usage: backtest-imf.ts <data-dir> <out.md>')
const econ = JSON.parse(fs.readFileSync('src/data/wb-economies.json', 'utf8')) as { economies: string[][] }
const ISO = new Set(econ.economies.map(e => e[0]))
// DBnomics keeps the WEO's own codes, which differ from ISO3 for Kosovo and the West Bank and Gaza
const FIX: Record<string, string> = { UVK: 'XKX', KOS: 'XKX', WBG: 'PSE' }
const FIRST = 2007, LAST = 2024, SPLIT = 2016, CAP = 20
const SERIES = [
  { id: 'NY.GDP.MKTP.KD.ZG', weo: 'NGDP_RPCH', label: 'GDP growth', minHist: 30, anchored: false },
  { id: 'FP.CPI.TOTL.ZG', weo: 'PCPIPCH', label: 'Inflation', minHist: 30, anchored: false },
  { id: 'SL.UEM.TOTL.ZS', weo: 'LUR', label: 'Unemployment', minHist: 15, anchored: true },
]
type Table = Map<string, Map<number, number>>

function loadWb(id: string): Table {
  const raw = JSON.parse(fs.readFileSync(`${DATA}/${id}.json`, 'utf8'))
  if (raw[0].pages !== 1) throw new Error(`${id} is paginated`)
  const out: Table = new Map()
  for (const r of raw[1]) {
    if (r.value == null || !ISO.has(r.countryiso3code)) continue
    if (!out.has(r.countryiso3code)) out.set(r.countryiso3code, new Map())
    out.get(r.countryiso3code)!.set(+r.date, r.value)
  }
  return out
}
function loadWeo(edition: string, subject: string): Table | null {
  const f = `${DATA}/${edition}-${subject}.json`
  if (!fs.existsSync(f)) return null
  const raw = JSON.parse(fs.readFileSync(f, 'utf8')) as { series?: { num_found: number; docs: { dimensions: Record<string, string>; period: string[]; value: (number | string | null)[] }[] } }
  if (!raw.series?.docs.length) return null
  if (raw.series.num_found > raw.series.docs.length) throw new Error(`${f} is truncated`)
  const out: Table = new Map()
  for (const d of raw.series.docs) {
    const code = d.dimensions['weo-country'], iso = (FIX[code] ?? code).toUpperCase()
    if (!ISO.has(iso)) continue
    out.set(iso, new Map(d.period.flatMap((p, i) => typeof d.value[i] === 'number' ? [[+p, d.value[i] as number]] : [])))
  }
  return out
}

interface Row { iso: string; T: number; h: number; actual: number; ship: number; imf: number; avg: number; half: number }
type Model = 'imf' | 'avg'
const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length
const err = (r: Row, m: Model | 'ship') => Math.abs(r[m] - r.actual)

function collect(s: typeof SERIES[number], month: '04' | '10'): Row[] {
  const wb = loadWb(s.id), rows: Row[] = []
  for (let T = FIRST; T <= LAST; T++) {
    const weo = loadWeo(`${T + 1}-${month}`, s.weo)
    if (!weo) continue
    for (const [iso, vals] of wb) {
      const w = weo.get(iso)
      if (!w || !vals.has(T)) continue
      const pts: Pt[] = [...vals].filter(([y]) => y <= T).map(([x, y]) => ({ x, y })).sort((a, b) => a.x - b.x)
      if (pts.length < s.minHist) continue
      const hf = headlineForecast(s.id, pts, 3)
      if (!hf) continue
      for (let h = 1; h <= 3; h++) {
        const actual = vals.get(T + h), f = w.get(T + h), base = w.get(T)
        if (actual === undefined || f === undefined || (s.anchored && base === undefined)) continue
        const p = hf.forecast.points[h - 1]
        const imf = s.anchored ? vals.get(T)! + (f - base!) : f
        rows.push({ iso, T, h, actual, ship: p.value, imf, avg: (p.value + imf) / 2, half: (p.hi - p.lo) / 2 })
      }
    }
  }
  return rows
}

/** Per economy: MAE of the model over the shipped one; geometric mean across economies and share below 1. */
function compare(rows: Row[], m: Model, minN: number) {
  const by = new Map<string, Row[]>()
  for (const r of rows) { const a = by.get(r.iso); if (a) a.push(r); else by.set(r.iso, [r]) }
  const ratios = [...by.values()].filter(v => v.length >= minN).map(v => mean(v.map(r => err(r, m))) / mean(v.map(r => err(r, 'ship')))).filter(x => Number.isFinite(x) && x > 0)
  return { n: ratios.length, ratio: Math.exp(mean(ratios.map(Math.log))), wins: ratios.filter(x => x < 1).length }
}
function dm(rows: Row[], m: Model) {
  const years = [...new Set(rows.map(r => r.T))].sort()
  const by = (k: Model | 'ship') => years.map(T => mean(rows.filter(r => r.T === T).map(r => Math.min(CAP, err(r, k)))))
  return dieboldMariano(by(m), by('ship'), 1)
}

const f2 = (v: number) => v.toFixed(2)
const out: string[] = []
const verdicts: string[] = []
for (const s of SERIES) {
  for (const month of ['04', '10'] as const) {
    const rows = collect(s, month)
    const early = rows.filter(r => r.T < SPLIT), late = rows.filter(r => r.T >= SPLIT)
    const origins = [...new Set(rows.map(r => r.T))].sort()
    out.push(`## ${s.label}, ${month === '04' ? 'April edition (decides)' : 'October edition (secondary)'}`, '',
      `Origins ${origins[0]}–${origins[origins.length - 1]} (${origins.length}), ${rows.filter(r => r.h === 1).length} one-year-ahead forecasts.`, '',
      '| Model | Horizon | Error vs shipped, 2007–2015 | Lower in | Error vs shipped, 2016–2024 | Lower in | All origins | Lower in | DM p |', '|---|---|---|---|---|---|---|---|---|')
    const pass: { m: Model; ratio: number }[] = []
    for (const m of ['imf', 'avg'] as const) {
      let ok = true
      for (let h = 1; h <= 3; h++) {
        const at = (r: Row[]) => r.filter(x => x.h === h)
        const a = compare(at(early), m, 5), b = compare(at(late), m, 5), all = compare(at(rows), m, 5)
        const d = h === 1 ? dm(at(rows), m) : null
        if (!(a.ratio < 1 && b.ratio < 1)) ok = false
        if (h === 1 && !(a.wins > a.n / 2 && b.wins > b.n / 2 && d && d.p < 0.05 / 6 && d.stat < 0)) ok = false
        out.push(`| ${m === 'imf' ? 'IMF' : 'Average'} | ${h} | ${f2(a.ratio)} | ${a.wins}/${a.n} | ${f2(b.ratio)} | ${b.wins}/${b.n} | ${f2(all.ratio)} | ${all.wins}/${all.n} | ${d ? d.p.toExponential(1) : ''} |`)
        if (h === 1) pass.push({ m, ratio: all.ratio })
      }
      if (!ok) pass.pop()
    }
    pass.sort((a, b) => a.ratio - b.ratio)
    if (month === '04') verdicts.push(`- **${s.label}:** ${pass.length ? `${pass.map(p => p.m === 'imf' ? 'IMF' : 'average').join(' and ')} passed; chosen: ${pass[0].m === 'imf' ? 'IMF' : 'average'}` : 'neither candidate passed; the headline stays'}.`)
    // interval for each model, by the protocol's rule: factor from early origins, coverage from late ones
    if (month === '04') {
      out.push('')
      for (const m of ['imf', 'avg'] as const) {
        const parts = [1, 2, 3].map(h => {
          const z = early.filter(r => r.h === h && Number.isFinite(r.half) && r.half > 0).map(r => err(r, m) / r.half).sort((x, y) => x - y)
          const k = z[Math.min(z.length - 1, Math.ceil(0.95 * (z.length + 1)) - 1)]
          const l = late.filter(r => r.h === h && Number.isFinite(r.half))
          return `×${k.toFixed(3)} (held ${(100 * l.filter(r => err(r, m) <= k * r.half).length / l.length).toFixed(1)}% of ${l.length})`
        })
        out.push(`${m === 'imf' ? 'IMF' : 'Average'} interval, factor on the shipped half-width at 1 / 2 / 3 years: ${parts.join(', ')}.`, '')
      }
      const ex = rows.filter(r => r.h === 1 && r.T !== 2019)
      out.push(`Without 2020 as the target year, one year ahead: IMF ${f2(compare(ex, 'imf', 5).ratio)}, average ${f2(compare(ex, 'avg', 5).ratio)}.`)
    }
    out.push('')
  }
}
fs.writeFileSync(OUT, ['# IMF and combined forecasts: results', '',
  'Generated by `scripts/backtest-imf.ts` under the rule in [`imf-combination-protocol.md`](imf-combination-protocol.md). "Error vs shipped" is the geometric mean across economies of the ratio of mean absolute errors: below 1 means the candidate missed by less than the shipped forecast. Actuals are today\'s World Bank figures, not first releases.', '',
  '## Verdict', '', ...verdicts, '', ...out].join('\n'))
console.log(verdicts.join('\n'))
