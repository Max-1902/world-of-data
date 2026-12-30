import { describe, it, expect } from 'vitest'
import { MINERAL_PRODUCTS, MINERAL_TRADE, findProducts, mineralWords, suppliersOf, usgsFacts } from './mineralTrade'
import { ISO2_TO_ISO3 } from './economies'
import usgs from '../data/minerals-usgs.json'

const graphite = MINERAL_PRODUCTS.find(p => p.hs === '2504')!

describe('mineral trade snapshot (UN Comtrade)', () => {
  it('has one entry per HS code, official wording and importers for each', () => {
    expect(new Set(MINERAL_PRODUCTS.map(p => p.hs)).size).toBe(MINERAL_PRODUCTS.length)
    expect(new Set(MINERAL_PRODUCTS.map(p => p.label)).size).toBe(MINERAL_PRODUCTS.length)
    for (const p of MINERAL_PRODUCTS) {
      expect(p.official.length, p.hs).toBeGreaterThan(3)
      expect(Object.keys(p.importers).length, p.label).toBeGreaterThan(0)
    }
  })
  it('suppliers never exceed the importer\'s total, stay above the cut-off and are ordered', () => {
    for (const p of MINERAL_PRODUCTS) for (const [iso2, m] of Object.entries(p.importers)) {
      const at = `${p.label} / ${iso2}`
      expect(ISO2_TO_ISO3.has(iso2), at).toBe(true)
      expect(m.usd, at).toBeGreaterThanOrEqual(MINERAL_TRADE.minImportsUsd)
      expect(m.t === null || m.t > 0, at).toBe(true)
      expect(m.s.reduce((a, s) => a + s[1], 0), at).toBeLessThanOrEqual(m.usd * 1.01)
      expect(new Set(m.s.map(s => s[0])).size, at).toBe(m.s.length)
      m.s.forEach((s, i) => {
        expect(s[0], at).toMatch(/^[A-Z]{2}$/)
        expect(s[1] / m.usd * 100, at).toBeGreaterThanOrEqual(MINERAL_TRADE.minShare * 0.99)
        if (i) expect(m.s[i - 1][1], at).toBeGreaterThanOrEqual(s[1])
      })
    }
  })
  it('names only minerals USGS has', () => {
    const known = new Set(usgs.rows.map(r => r.m))
    expect(MINERAL_PRODUCTS.filter(p => p.usgs && !known.has(p.usgs)).map(p => p.usgs)).toEqual([])
  })
})

describe('lookups', () => {
  it('finds every traded form of a mineral, and nothing for an unknown one', () => {
    expect(findProducts('graphite').map(p => p.hs).sort()).toEqual(['2504', '380110'])
    expect(findProducts('rare earths').map(p => p.hs)).toContain('2846')
    expect(findProducts('aluminum').map(p => p.hs)).toEqual(['7601'])
    expect(findProducts('gallium').map(p => p.hs)).toEqual(['811292'])
    expect(findProducts('unobtainium')).toEqual([])
    expect(findProducts('')).toEqual([])
  })
  it('lists suppliers by amount sold', () => {
    const s = suppliersOf(graphite)
    expect(s.map(x => x.iso2)).toContain('CN')
    expect(s.every((x, i) => !i || s[i - 1].usd >= x.usd)).toBe(true)
  })
  it('matches USGS export controls by the mineral\'s own name, not by a word inside another', () => {
    expect(mineralWords({ label: 'Rare-earth compounds' })).toEqual(['rare earth'])
    expect(usgsFacts(graphite, 'CN').controls).toHaveLength(1)
    expect(usgsFacts(graphite, 'ZW').controls).toEqual([])   // Zimbabwe: lithium ore only
    expect(usgsFacts(MINERAL_PRODUCTS.find(p => p.hs === '2609')!, 'CN').controls).toEqual([])   // "tin" is not in "platinum" or "indium"
  })
  it('quotes USGS output with its year', () => {
    expect(usgsFacts(graphite, 'CN').supplierOutput[0]).toMatch(/^Mine production 1\.4 Mt in 2025 \(est\.\), 78% of the world$/)
    expect(usgsFacts(MINERAL_PRODUCTS.find(p => p.hs === '380110')!, 'CN').supplierOutput).toEqual([])
  })
})
