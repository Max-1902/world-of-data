/**
 * Who buys each traded mineral from whom, in US$ and tonnes: UN Comtrade imports as the buyer reports them, a snapshot
 * written by scripts/build-mineral-trade.mjs. One entry per HS code, never added up across codes (tonnes of ore, metal
 * and compounds are not comparable). Loaded only by the exposure views.
 */
import generated from '../data/mineral-trade.json'
import type { UsgsFacts } from '../utils/mineralExposure'
import { USGS_SOURCE, exportControls, formatShare, formatUsgs, usgsRows, usgsShare } from './minerals'

/** [supplier ISO2, US$, tonnes or null, 1 when Comtrade estimated the weight] */
export type SupplierRow = [string, number, number | null, 1?]
export interface MineralImporter {
  /** the importer's newest reported year */
  y: number
  usd: number
  t: number | null
  /** 1 when Comtrade estimated the weight */
  e?: 1
  /** % of the total with no named country behind it */
  u?: number
  /** every supplier of at least `minShare` % of the total, largest first */
  s: SupplierRow[]
}
export interface MineralProduct { hs: string; label: string; usgs: string | null; official: string; importers: Record<string, MineralImporter> }

export const MINERAL_PRODUCTS = generated.products as unknown as MineralProduct[]
export const MINERAL_TRADE = { source: generated.source, retrieved: generated.retrieved, minImportsUsd: generated.minImportsUsd, minShare: generated.minShare }

/** Every supplier of a product with what the listed importers bought from it, largest first. */
export function suppliersOf(p: MineralProduct): { iso2: string; usd: number }[] {
  const sum = new Map<string, number>()
  for (const [buyer, m] of Object.entries(p.importers)) for (const [iso2, usd] of m.s) if (iso2 !== buyer) sum.set(iso2, (sum.get(iso2) ?? 0) + usd)
  return [...sum].map(([iso2, usd]) => ({ iso2, usd })).sort((a, b) => b.usd - a.usd)
}

const GENERIC: ReadonlySet<string> = new Set(['ore', 'and', 'unwrought', 'natural', 'artificial', 'incl', 'oxide', 'oxides', 'hydroxide', 'hydroxides', 'carbonate', 'compounds', 'metal', 'metals', 'powder', 'intermediates', 'mattes', 'refined', 'high', 'purity', 'acid', 'grade', 'rock', 'fertilizers', 'sponge'])
/** The mineral names in a product's label: "Rare-earth compounds" → ["rare earth"]. */
export function mineralWords(p: Pick<MineralProduct, 'label'>): string[] {
  return p.label.toLowerCase().replace('rare-earth', 'rare_earth').split(/[^a-z_]+/).filter(w => w && !GENERIC.has(w))
    .map(w => w === 'aluminium' ? 'aluminum' : w === 'tungstates' ? 'tungsten' : w === 'chromium' ? 'chrom' : w.replace('_', ' '))
}

/** Products a free-text name could mean ("graphite" → natural and artificial), biggest trade first. */
export function findProducts(query: string): MineralProduct[] {
  const q = query.toLowerCase().replace(/aluminum/g, 'aluminium').replace(/\bores\b/g, 'ore').replace(/rare[ -]earths?/g, 'rare-earth').split(/[^a-z0-9-]+/).filter(w => w && w !== 'and')
  const size = (p: MineralProduct) => Object.values(p.importers).reduce((a, m) => a + m.usd, 0)
  if (!q.length) return []
  return MINERAL_PRODUCTS.filter(p => p.hs === q[0] || q.every(w => p.label.toLowerCase().split(/[^a-z0-9-]+/).includes(w))).sort((a, b) => size(b) - size(a))
}

/** "Mine production: 1.4 Mt in 2025, 78% of the world" for every output stage USGS lists, newest year with a figure. */
function outputOf(iso2: string, mineral: string | null): string[] {
  if (!mineral) return []
  return usgsRows(iso2).filter(r => r.m === mineral && r.k === 'P').flatMap(r => {
    const year = Object.keys(r.y).sort().reverse().find(y => typeof r.y[y] === 'number' || /^[<>]/.test(String(r.y[y])))
    if (!year) return []
    const share = usgsShare(r, year)
    return [`${r.s} ${formatUsgs(r.y[year], r.u)} in ${year}${r.e?.includes(year) ? ' (est.)' : ''}${share === null ? '' : `, ${formatShare(share)} of the world`}`]
  })
}

/** What USGS says about a mineral in the supplier's and the buyers' countries. */
export function usgsFacts(p: MineralProduct, supplier: string): UsgsFacts {
  const words = mineralWords(p)
  return {
    supplierOutput: outputOf(supplier, p.usgs),
    controls: exportControls(supplier).filter(c => words.some(w => new RegExp(`\\b${w}`, 'i').test(c.what))),
    buyerOutput: iso2 => outputOf(iso2, p.usgs),
    source: USGS_SOURCE.name,
  }
}
