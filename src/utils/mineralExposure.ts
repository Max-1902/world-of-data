/**
 * Mineral supply cuts: which importers a cut in one supplier's exports of one mineral reaches, and how much they would
 * miss. Pure, no network. Same rules as utils/exposure.ts: every step says whether it is reported or assumed, and a
 * figure the data leaves out is a bound, never a guess.
 *
 * Measured against each buyer's own imports of the mineral and in amounts, not against GDP: most of these minerals are a
 * tiny part of any economy's money, and the exposure is the material itself.
 */
import type { MineralProduct } from '../services/mineralTrade'
import type { Step } from './exposure'
import { formatAmount } from '../services/minerals'

export interface MineralRow {
  iso2: string
  name: string
  year: number
  /** what it buys from the supplier: share of its imports of the mineral by value, US$, tonnes (null: weight not reported) */
  share: number
  usd: number
  tonnes: number | null
  /** the weight is Comtrade's estimate */
  estimated: boolean
  /** with an assumed cut: what would be missing */
  lost?: { share: number; usd: number; tonnes: number | null }
  path: Step[]
}
export interface MineralExposure {
  title: string
  shared: Step[]
  /** largest purchase first */
  rows: MineralRow[]
  /** importers listed for the mineral that report less than the cut-off from this supplier */
  below: string[]
  importers: number
  caveats: string[]
}
/** Facts from USGS the trace quotes; the caller looks them up. */
export interface UsgsFacts {
  /** the supplier's own output, e.g. "Mine production: 1.4 Mt in 2025, 78% of the world" */
  supplierOutput: readonly string[]
  /** export controls whose text names the mineral */
  controls: readonly { type: string; what: string }[]
  /** a buyer's own output, same wording */
  buyerOutput: (iso2: string) => readonly string[]
  source: string
}

const COMTRADE = 'UN Comtrade'
export function fmtUsd(v: number): string {
  const [n, unit] = v >= 1e9 ? [v / 1e9, 'bn'] : v >= 1e6 ? [v / 1e6, 'm'] : [v / 1e3, 'k']
  return `US$${n >= 100 ? Math.round(n) : Number(n.toPrecision(2))}${unit}`
}
export const fmtTonnes = (t: number | null, estimated = false) => (t === null ? 'weight not reported' : `${formatAmount(t, 't')}${estimated ? ' (est.)' : ''}`)
export const fmtPct = (v: number) => (v > 0 && v < 0.1 ? '<0.1%' : `${v >= 10 ? Math.round(v) : Math.round(v * 10) / 10}%`)

export function traceMineral(product: MineralProduct, supplier: string, nameOf: (iso2: string) => string, usgs: UsgsFacts, minShare: number, cutPct?: number): MineralExposure {
  const cut = cutPct && cutPct > 0 ? Math.min(100, cutPct) : undefined
  const from = nameOf(supplier), what = product.label
  const buyers = Object.entries(product.importers).filter(([iso2]) => iso2 !== supplier)
  const rows: MineralRow[] = []
  const below: string[] = []
  for (const [iso2, m] of buyers) {
    const name = nameOf(iso2)
    const hit = m.s.find(s => s[0] === supplier)
    if (!hit) { below.push(name); continue }
    const [, usd, tonnes, est] = hit
    const share = Math.min(100, (usd / m.usd) * 100)
    const others = m.s.filter(s => s[0] !== supplier).slice(0, 3).map(s => `${nameOf(s[0])} ${fmtPct((s[1] / m.usd) * 100)}`)
    const year = String(m.y)
    const path: Step[] = [
      { kind: 'observed', text: `${name} imported ${fmtUsd(m.usd)} of this in ${year}, ${fmtTonnes(m.t, !!m.e)}.`, source: COMTRADE, year },
      { kind: 'observed', text: `${fmtUsd(usd)} of it came from ${from}, ${fmtTonnes(tonnes, !!est)}: ${fmtPct(share)} by value.`, source: COMTRADE, year },
      { kind: 'observed', text: others.length ? `Next largest suppliers: ${others.join(', ')}. Whether they could sell more is not in the data.` : `No other supplier reaches ${minShare}% of the total.`, source: COMTRADE, year },
    ]
    if (m.u) path.push({ kind: 'observed', text: `${fmtPct(m.u)} of the total has no named country behind it, so ${from}'s real share could be higher.`, source: COMTRADE, year })
    const own = usgs.buyerOutput(iso2)
    if (own.length) path.push({ kind: 'observed', text: `${name}'s own output: ${own.join('; ')}.`, source: usgs.source })
    const row: MineralRow = { iso2, name, year: m.y, share, usd, tonnes, estimated: !!est, path }
    if (cut) {
      row.lost = { share: share * cut / 100, usd: usd * cut / 100, tonnes: tonnes === null ? null : tonnes * cut / 100 }
      path.push({ kind: 'assumption', text: `With the assumed ${cut}% cut: ${fmtUsd(row.lost.usd)}${row.lost.tonnes === null ? '' : ` or ${fmtTonnes(row.lost.tonnes, !!est)}`} a year missing, ${fmtPct(row.lost.share)} of ${name}'s imports of it, before stocks, its own output or other suppliers fill the gap.` })
    }
    rows.push(row)
  }
  rows.sort((a, b) => b.usd - a.usd || a.name.localeCompare(b.name))

  const all = buyers.reduce((a, [, m]) => a + m.usd, 0), sold = rows.reduce((a, r) => a + r.usd, 0)
  const years = [...new Set(buyers.map(([, m]) => m.y))].sort()
  const span = years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : String(years[0] ?? '')
  const shared: Step[] = [{ kind: 'observed', text: `${what} (HS ${product.hs}): ${rows.length} importers bought ${fmtUsd(sold)} from ${from}, ${fmtPct(all ? (sold / all) * 100 : 0)} of what the ${buyers.length} importers covered here bought abroad.`, source: COMTRADE, year: span }]
  if (usgs.supplierOutput.length) shared.push({ kind: 'observed', text: `${from}'s output: ${usgs.supplierOutput.join('; ')}.`, source: usgs.source })
  for (const c of usgs.controls) shared.push({ kind: 'observed', text: `Already in force in ${from}: ${c.type.charAt(0).toLowerCase()}${c.type.slice(1)}. ${c.what}`, source: usgs.source })
  shared.push({ kind: 'assumption', text: cut ? `${from}'s exports of this fall by ${cut}%, for every buyer alike.` : `Supply of this from ${from} is disrupted.` })
  return {
    title: `Who buys ${what.charAt(0).toLowerCase()}${what.slice(1)} from ${from}`,
    shared, rows, below: below.sort((a, b) => a.localeCompare(b)), importers: buyers.length,
    caveats: [
      'Direct imports only: material that reaches a country through a third one, or inside finished goods such as batteries and magnets, is not counted.',
      'Buyers\' own reports for their newest year. Taiwan does not report to UN Comtrade, so it appears as a supplier but never as a buyer.',
      'First-order only: no price rise, stocks, substitution, rerouting or loss of output in the industries that use the material.',
      `Importers buying under US$1m a year are left out, and suppliers under ${minShare}% of an importer's total are not listed for it.`,
      'Weights are as published. "est." marks UN Comtrade\'s own estimates, and a few reported weights are implausible for the money paid, so shares use value.',
    ],
  }
}

/** Plain-text version for the AI analyst, computed here so the model can cite it rather than recall figures. */
export function summarizeMineral(res: MineralExposure, top = 10): string {
  const line = (r: MineralRow) => `${r.name} (${r.year}): ${fmtUsd(r.usd)}, ${fmtTonnes(r.tonnes, r.estimated)}, ${fmtPct(r.share)} of its imports${r.lost ? `; assumed cut removes ${fmtUsd(r.lost.usd)}${r.lost.tonnes === null ? '' : ` / ${fmtTonnes(r.lost.tonnes, r.estimated)}`}, ${fmtPct(r.lost.share)} of its imports` : ''}`
  const dependent = [...res.rows].sort((a, b) => b.share - a.share).slice(0, 5)
  return [
    `${res.title}.`,
    ...res.shared.map(s => `[${s.kind}] ${s.text}${s.source ? ` (${s.source}${s.year ? `, ${s.year}` : ''})` : ''}`),
    `Largest buyers: ${res.rows.slice(0, top).map(line).join('; ') || 'none'}`,
    `Most dependent by share: ${dependent.map(r => `${r.name} ${fmtPct(r.share)}`).join(', ') || 'none'}`,
    `Caveats: ${res.caveats.join(' ')}`,
  ].join('\n')
}
