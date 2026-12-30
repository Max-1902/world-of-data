#!/usr/bin/env node
/**
 * Builds src/data/minerals-usgs.json: production, capacity and reserves by country for every mineral in the USGS Mineral
 * Commodity Summaries, plus the export controls USGS lists.
 *
 * Source: USGS "Mineral Commodity Summaries 2026 Data Release" (doi 10.5066/P1WKQ63T), CSV files on ScienceBase, free,
 * keyless and in the US public domain. Production is 2024 (reported or estimated) and 2025 (USGS estimates).
 *
 * Nothing is typed in by hand except display names. Amounts are converted to one base unit per kind (tonnes, carats, cubic
 * metres, litres) by exact factors. What USGS does not give as a number is kept as its own code, never turned into one:
 *   'W' withheld, 'NA' not available, 's' less than half a unit, '>n' / '<n' bounds, or a word such as 'Large'.
 * USGS's dash is a zero. "Other countries" has no country, so it is left out; "World total" is kept for the shares.
 *
 * Usage: node scripts/build-minerals.mjs
 */
import { readFile, writeFile } from 'node:fs/promises'

const ITEM = '696a75d5d4be0228872d3bf8'
const OUT = 'src/data/minerals-usgs.json'
const EDITION = 'Mineral Commodity Summaries 2026'
const DOI = 'https://doi.org/10.5066/P1WKQ63T'

function parseCsv(text) {
  const rows = []
  let row = [], field = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field); rows.push(row); row = []; field = ''
    } else field += c
  }
  if (field || row.length) { row.push(field); rows.push(row) }
  const [head, ...body] = rows
  return body.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h.replace(/^\uFEFF/, ''), r[i].trim()])))
}

const get = async (url, attempt = 0) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) })
  if (res.status >= 500 && attempt < 4) { await new Promise(r => setTimeout(r, 2000 * (attempt + 1))); return get(url, attempt + 1) }
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  return res
}
// Node 22 decodes 'windows-1252' as Latin-1, which loses exactly the characters that matter here (USGS's dash is a zero)
const C1 = { '\x85': '…', '\x91': '‘', '\x92': '’', '\x93': '“', '\x94': '”', '\x96': '–', '\x97': '—' }
const decode = (buf, encoding) => {
  const text = new TextDecoder(encoding).decode(buf)
  return encoding === 'utf-8' ? text : text.replace(/[\x80-\x9f]/g, c => C1[c] ?? c)
}
const { files } = await (await get(`https://www.sciencebase.gov/catalog/item/${ITEM}?format=json`)).json()
const file = async (name, encoding) => {
  const f = files.find(x => x.name === name)
  if (!f) throw new Error(`${name} is not in the data release`)
  return parseCsv(decode(await (await get(f.downloadUri ?? f.url)).arrayBuffer(), encoding))
}
const [data, controls] = await Promise.all([file('MCS2026_Commodities_Data.csv', 'windows-1252'), file('MCS2026_T4_Country_Export_Control.csv', 'utf-8')])

// ── countries ──
// Only codes the repo's own economies list knows (plus Taiwan, which the World Bank leaves out): Intl also names retired
// codes, so an open lookup would file Germany under the GDR's "DD".
const { economies } = JSON.parse(await readFile('src/data/wb-economies.json', 'utf8'))
const regions = new Intl.DisplayNames(['en'], { type: 'region' })
const byName = new Map([...economies.map(e => e[1]), 'TW'].map(code => [regions.of(code).replace(' & ', ' and '), code]))
// USGS's spellings that the standard names don't match
for (const [n, c] of Object.entries({ 'Korea, Republic of': 'KR', 'Korea, North': 'KP', 'Congo (Kinshasa)': 'CD', 'Congo (Brazzaville)': 'CG', Turkey: 'TR', Burma: 'MM', 'The Bahamas': 'BS', 'Côte d’Ivoire': 'CI' })) byName.set(n, c)
const NOT_COUNTRIES = new Set(['Other countries', 'World total', 'China, Germany, and Russia'])
const unknown = [...new Set([...data, ...controls].map(r => r.Country))].filter(n => !byName.has(n) && !NOT_COUNTRIES.has(n))
if (unknown.length) console.warn('Names without a code:', unknown.join(' | '))
const iso = name => {
  const code = byName.get(name)
  if (!code) throw new Error(`Unknown country name in the USGS file: "${name}"`)
  return code
}

// ── units and values ──
const UNITS = {
  'thousand metric tons': ['t', 1e3], 'metric tons': ['t', 1], tons: ['t', 1], 'thousand metric dry tons': ['t', 1e3], 'million metric tons': ['t', 1e6], kilograms: ['t', 1e-3],
  'thousands of carats': ['ct', 1e3], 'million carats': ['ct', 1e6], 'million cubic meters': ['m3', 1e6], 'million liters': ['L', 1e6],
}
const num = s => (/^[\d,]+(\.\d+)?$/.test(s) ? Number(s.replace(/,/g, '')) : null)
function value(raw, factor) {
  if (raw === '—') return 0
  const n = num(raw)
  const scale = v => Number((v * factor).toPrecision(12))
  if (n !== null) return scale(n)
  const bound = /^([<>])([\d,.]+)$/.exec(raw)
  return bound ? `${bound[1]}${scale(num(bound[2]))}` : raw
}

// ── names ──
const RENAME = { 'Platinum-Group Metals': 'Platinum-group metals', 'Niobium (Columbium)': 'Niobium', 'Nitrogen (Fixed)—Ammonia': 'Ammonia (nitrogen content)', 'Tio2 Pigment': 'TiO₂ pigment' }
const mineral = s => RENAME[s] ?? s.replace(/ (And|Oxide|Nepheline|Slag|Related|Minerals|Ore|Metal|Rock|Ash|Earths|Compounds|Pigments|Mineral|Concentrates|Sponge|Steel|Gravel|Pumicite|Syenite|Pyrophyllite)\b/g, w => w.toLowerCase())
/** One row's stage without USGS's typographic extras, so a country and the world total carry the same text. */
function stage(detail, name) {
  let s = detail.replace(/\s*\((thousand|million) metric tons[^)]*\)|,?\s*\(million liters\)/i, '').replace(/[:,]?\s*rounded$/i, '').replace(/—/g, ': ')
  s = s.replace(/^(.*?):\s*(.*)$/, (_, a, b) => (b.toLowerCase() === name.toLowerCase() ? a : `${a}: ${b.toLowerCase()}`))
  return s.replace(/k2o/i, 'K₂O').replace(/cr2o3/i, 'Cr₂O₃').trim()
}

// chapters whose "table" is a sentence (a range or a world guess), not figures by country
const PROSE = new Set(['Iron And Steel Slag', 'Scandium', 'Rubidium', 'Yttrium'])

const rows = new Map() // country|mineral|kind|stage → row
const critical = new Set(), basis = {}
for (const r of data) {
  if (PROSE.has(r.Commodity)) continue
  const kind = { Production: 'P', Capacity: 'C', Reserves: 'R' }[r.Statistics]
  if (!kind || r.Section.startsWith('Salient') || (NOT_COUNTRIES.has(r.Country) && r.Country !== 'World total')) continue
  const [unit, factor] = UNITS[r.Unit] ?? (() => { throw new Error(`Unknown unit "${r.Unit}"`) })()
  const m = mineral(r.Commodity)
  const c = r.Country === 'World total' ? 'WORLD' : iso(r.Country)
  const s = stage(r['Statistics_detail'], m)
  if (r['Is critical mineral 2025'] === 'Yes') critical.add(m)
  const content = /^\(Data in ([^)]*(?:\([^)]*\)[^)]*)*?),? unless otherwise/.exec(r['Other notes'])?.[1]
  const of = content?.split(', ').slice(1).join(', ').replace(/,\s*$/, '') // "metric tons, lithium content" → what the tonnes are of
  if (of) basis[m] = of
  const key = [c, m, kind, s.toLowerCase()].join('|')
  const row = rows.get(key) ?? { c, m, k: kind, s, u: unit, y: {} }
  if (row.u !== unit) throw new Error(`Mixed units for ${key}`)
  if (r.Year in row.y) throw new Error(`Two values for ${key} ${r.Year}`)
  row.y[r.Year] = value(r.Value, factor)
  if (/^Estimated/.test(r.Notes)) (row.e ??= []).push(r.Year)
  rows.set(key, row)
}
// a country listed only with zeros and no information says nothing: leave it out
const kept = [...rows.values()].filter(r => Object.values(r.y).some(v => v !== 0))
if (kept.length < 900) throw new Error(`Only ${kept.length} rows, expected about 1,400: the file format has changed`)

const exportControls = controls.map(r => ({ c: iso(r.Country), type: r.Control_Type, what: r.Commodity_Year, url: r.Data_source }))
const out = {
  source: `USGS ${EDITION} data release`, doi: DOI, retrieved: new Date().toISOString().slice(0, 10),
  controlsNote: controls[0].Notes, critical: [...critical].sort(), basis, controls: exportControls,
  rows: kept.sort((a, b) => a.m.localeCompare(b.m) || a.k.localeCompare(b.k) || a.c.localeCompare(b.c)),
}
const head = JSON.stringify({ ...out, rows: undefined }).slice(0, -1)
await writeFile(OUT, `${head},"rows":[\n${out.rows.map(r => JSON.stringify(r)).join(',\n')}\n]}\n`)
console.log(`${out.rows.length} rows, ${new Set(out.rows.map(r => r.c)).size - 1} countries, ${new Set(out.rows.map(r => r.m)).size} minerals, ${exportControls.length} export controls`)
