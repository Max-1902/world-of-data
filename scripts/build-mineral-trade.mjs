#!/usr/bin/env node
/**
 * Builds src/data/mineral-trade.json: who buys each traded mineral from whom, in US$ and tonnes, for the mineral supply
 * cuts in the Shock Exposure panel (src/services/mineralTrade.ts).
 *
 * Source: UN Comtrade public preview API (free, keyless): goods imports as each importing country reports them, for its
 * newest reported year. One entry per HS code: ore, metal and compounds are never added up, because their tonnes are not
 * comparable. Importers under MIN_IMPORTS and suppliers under MIN_SHARE of an importer's total are left out.
 *
 * Hand-typed here: which HS codes to fetch, short labels for them, and the USGS mineral each belongs to. The official HS
 * wording is stored beside each label.
 *
 * Usage: node scripts/build-mineral-trade.mjs   (1 to 2 hours, mostly waiting for the hourly quota; resumes from its cache if interrupted)
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const OUT = 'src/data/mineral-trade.json'
const MIN_IMPORTS = 1e6 // US$
const MIN_SHARE = 1 // %
const YEARS = [2025, 2024, 2023]
const PREVIEW_CAP = 500 // rows per call; the preview does not say when it cut some off
const CT = 'https://comtradeapi.un.org/public/v1/preview/C/A/HS'
const REF = 'https://comtradeapi.un.org/files/v1/app/reference'
const UA = 'WorldOfData-trade-snapshot/1.0 (open research dashboard build script)'

/** HS code → [label, USGS mineral name (null: USGS has no matching entry)] */
const PRODUCTS = {
  2504: ['Graphite, natural', 'Graphite (Natural)'], 380110: ['Graphite, artificial', null],
  2846: ['Rare-earth compounds', 'Rare earths'], 280530: ['Rare-earth metals', 'Rare earths'],
  811292: ['Gallium, germanium, indium, niobium and vanadium, unwrought', null],
  282520: ['Lithium oxide and hydroxide', 'Lithium'], 283691: ['Lithium carbonate', 'Lithium'],
  2605: ['Cobalt ore', 'Cobalt'], 810520: ['Cobalt, unwrought and intermediates', 'Cobalt'], 2822: ['Cobalt oxides and hydroxides', 'Cobalt'],
  2604: ['Nickel ore', 'Nickel'], 7501: ['Nickel mattes and intermediates', 'Nickel'], 7502: ['Nickel, unwrought', 'Nickel'],
  2603: ['Copper ore', 'Copper'], 7403: ['Copper, refined', 'Copper'],
  2611: ['Tungsten ore', 'Tungsten'], 284180: ['Tungstates', 'Tungsten'], 810110: ['Tungsten powder', 'Tungsten'],
  261710: ['Antimony ore', 'Antimony'], 811010: ['Antimony, unwrought', 'Antimony'], 282580: ['Antimony oxides', 'Antimony'],
  2606: ['Bauxite', 'Bauxite'], 281820: ['Alumina', 'Alumina'], 7601: ['Aluminium, unwrought', 'Aluminum'],
  2601: ['Iron ore', 'Iron ore'], 2602: ['Manganese ore', 'Manganese'], 2610: ['Chromium ore', 'Chromium'],
  2607: ['Lead ore', 'Lead'], 2608: ['Zinc ore', 'Zinc'], 7901: ['Zinc, unwrought', 'Zinc'], 2609: ['Tin ore', 'Tin'], 8001: ['Tin, unwrought', 'Tin'],
  2614: ['Titanium ore', 'Titanium mineral concentrates'], 810820: ['Titanium, unwrought (incl. sponge)', 'Titanium sponge metal'],
  2613: ['Molybdenum ore', 'Molybdenum'], 2615: ['Niobium, tantalum, vanadium and zirconium ore', null],
  810411: ['Magnesium, unwrought', 'Magnesium metal'], 280461: ['Silicon, high purity (polysilicon)', null], 280469: ['Silicon metal', 'Silicon'],
  711011: ['Platinum, unwrought', 'Platinum'], 711021: ['Palladium, unwrought', 'Palladium'],
  2510: ['Phosphate rock', 'Phosphate rock'], 3104: ['Potash fertilizers', 'Potash'], 252922: ['Fluorspar, acid grade', 'Fluorspar'], 251110: ['Barite', 'Barite'],
}

const sleep = ms => new Promise(r => setTimeout(r, ms))
const CACHE = join(tmpdir(), 'comtrade-mineral-cache')
let calls = 0

async function get(url) {
  for (let tries = 0; tries < 12; tries++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60_000) }).catch(() => null)
    if (res?.ok) { const json = await res.json().catch(() => null); if (json) return json }
    if (res?.status === 403) {
      // "Out of call volume quota. Quota will be replenished in 00:45:18."
      const m = /(\d+):(\d+):(\d+)/.exec(await res.text())
      const wait = m ? ((+m[1] * 60 + +m[2]) * 60 + +m[3] + 15) * 1000 : 10 * 60_000
      console.warn(`quota exhausted, waiting ${Math.round(wait / 60000)} min`)
      await sleep(wait)
    } else if (res && res.status !== 429 && res.status < 500 && !res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
    else await sleep(4000)
  }
  throw new Error(`no answer from ${url}`)
}

async function comtrade(params) {
  const url = `${CT}?${new URLSearchParams({ flowCode: 'M', partner2Code: 0, motCode: 0, customsCode: 'C00', ...params })}`
  const file = join(CACHE, createHash('sha1').update(url).digest('hex') + '.json')
  try { return JSON.parse(await readFile(file, 'utf8')) } catch { /* not cached yet */ }
  await sleep(1500) // the preview answers HTTP 429 at about 1 request/second
  calls++
  const rows = ((await get(url)).data ?? []).map(r => ({ r: r.reporterCode, p: r.partnerCode, c: String(r.cmdCode), usd: r.primaryValue, kg: r.netWgt, est: r.isNetWgtEstimated }))
  await mkdir(CACHE, { recursive: true })
  await writeFile(file, JSON.stringify(rows))
  return rows
}

/** Splits `list` until no call reaches the row cap, so a cut-off answer is never used. */
async function complete(list, key, params) {
  const rows = await comtrade({ ...params, [key]: list.join(',') })
  if (rows.length < PREVIEW_CAP) return rows
  if (list.length === 1) throw new Error(`more than ${PREVIEW_CAP} rows for ${key} ${list[0]} ${JSON.stringify(params)}`)
  const mid = Math.ceil(list.length / 2)
  return [...await complete(list.slice(0, mid), key, params), ...await complete(list.slice(mid), key, params)]
}
const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, (i + 1) * n))

const [{ results: reporterRef }, { results: partnerRef }, { results: hsRef }] = await Promise.all(['Reporters', 'partnerAreas', 'H6'].map(f => get(`${REF}/${f}.json`)))
const current = r => !r.isGroup && !r.entryExpiredDate
const reporterIso = new Map(reporterRef.filter(r => current(r) && r.reporterCodeIsoAlpha2).map(r => [r.reporterCode, r.reporterCodeIsoAlpha2]))
// 490 "Other Asia, nes" is where Comtrade records most trade with Taiwan
const partnerIso = new Map([...partnerRef.filter(p => current(p) && p.PartnerCodeIsoAlpha2).map(p => [p.PartnerCode, p.PartnerCodeIsoAlpha2]), [490, 'TW']])
const official = new Map(hsRef.map(h => [h.id, h.text.replace(/^\d+ - /, '')]))
const codes = Object.keys(PRODUCTS)
for (const c of codes) if (!official.has(c)) throw new Error(`HS ${c} is not a current HS 2022 code`)

// each importer's newest reported year, judged on all products together: a product missing in that year means none was bought
const totals = new Map() // `${year}|${reporter}|${code}` → row
const yearOf = new Map()
for (const year of YEARS) {
  for (const part of chunks(codes, 3)) {
    for (const r of await complete(part, 'cmdCode', { period: year, partnerCode: 0 })) {
      if (!reporterIso.has(r.r)) continue
      totals.set(`${year}|${r.r}|${r.c}`, r)
      if (!yearOf.has(r.r)) yearOf.set(r.r, year)
    }
  }
  console.log(`${year}: ${[...yearOf.values()].filter(y => y === year).length} importers, ${calls} calls so far`)
}

const num = v => Number(v.toPrecision(4))
const tonnes = r => (r.kg > 0 ? num(r.kg / 1000) : null)

// The preview allows about 55 calls an hour, so requests are packed: one call covers a product's buyers, or several
// products with few buyers each. About 10 suppliers per buyer keeps PACK pairs under the row cap; complete() splits the rest.
const PACK = 34
const buyersOf = (year, code) => [...yearOf].filter(([r, y]) => y === year && (totals.get(`${year}|${r}|${code}`)?.usd ?? 0) >= MIN_IMPORTS).map(([r]) => r)
const batches = []
for (const year of YEARS) {
  let open = null
  for (const code of codes.map(c => ({ c, n: buyersOf(year, c).length })).filter(x => x.n).sort((a, b) => a.n - b.n)) {
    const buyers = buyersOf(year, code.c)
    if (code.n > PACK / 2) { for (const part of chunks(buyers, Math.ceil(code.n / Math.ceil(code.n / PACK)))) batches.push({ year, codes: [code.c], buyers: part }); continue }
    if (!open || open.pairs + code.n > PACK) batches.push(open = { year, codes: [], buyers: [], pairs: 0 })
    open.codes.push(code.c); open.pairs += code.n; open.buyers = [...new Set([...open.buyers, ...buyers])]
  }
}
console.log(`${batches.length} supplier requests`)
const bySale = new Map() // `${year}|${reporter}|${code}` → supplier rows
for (const [i, b] of batches.entries()) {
  for (const r of await complete(b.buyers, 'reporterCode', { period: b.year, cmdCode: b.codes.join(',') })) {
    const k = `${b.year}|${r.r}|${r.c}`
    bySale.set(k, [...(bySale.get(k) ?? []), r])
  }
  if (i % 10 === 9) console.log(`${i + 1}/${batches.length} (${calls} calls)`)
}

const products = []
for (const code of codes) {
  const importers = {}
  for (const year of YEARS) {
    for (const rep of buyersOf(year, code)) {
      const total = totals.get(`${year}|${rep}|${code}`)
      const from = (bySale.get(`${year}|${rep}|${code}`) ?? []).filter(r => r.p !== 0 && r.usd > 0)
      if (!from.length) throw new Error(`HS ${code}, reporter ${rep}: a total but no suppliers`)
      const suppliers = from.filter(r => partnerIso.has(r.p) && (r.usd / total.usd) * 100 >= MIN_SHARE).sort((a, b) => b.usd - a.usd)
      const unassigned = from.filter(r => !partnerIso.has(r.p)).reduce((a, r) => a + r.usd, 0)
      const all = from.reduce((a, r) => a + r.usd, 0)
      if (all > total.usd * 1.01) throw new Error(`HS ${code}, reporter ${rep}: suppliers add up to more than the total`)
      importers[reporterIso.get(rep)] = {
        y: year, usd: Math.round(total.usd), t: tonnes(total), ...(total.est ? { e: 1 } : {}),
        // % of the total with no named country behind it (confidential, "areas nes", or missing from the breakdown)
        ...((total.usd - all + unassigned) / total.usd >= 0.005 ? { u: Math.round(((total.usd - all + unassigned) / total.usd) * 1000) / 10 } : {}),
        s: suppliers.map(r => [partnerIso.get(r.p), Math.round(r.usd), tonnes(r), ...(r.est ? [1] : [])]),
      }
    }
  }
  const [label, usgs] = PRODUCTS[code]
  products.push({ hs: code, label, usgs, official: official.get(code), importers })
  console.log(`${code} ${label}: ${Object.keys(importers).length} importers`)
}

const head = { source: 'UN Comtrade (imports as reported by the buyer, HS 2022)', url: 'https://comtradeplus.un.org/', retrieved: new Date().toISOString().slice(0, 10), minImportsUsd: MIN_IMPORTS, minShare: MIN_SHARE }
await writeFile(OUT, `${JSON.stringify(head, null, 2).slice(0, -2)},\n  "products": [\n${products.map(p => `    ${JSON.stringify(p)}`).join(',\n')}\n  ]\n}\n`)
console.log(`wrote ${OUT}: ${products.length} products, ${calls} calls`)
