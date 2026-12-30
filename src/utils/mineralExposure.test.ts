import { describe, it, expect } from 'vitest'
import { fmtPct, fmtTonnes, fmtUsd, summarizeMineral, traceMineral, type UsgsFacts } from './mineralExposure'
import type { MineralProduct } from '../services/mineralTrade'

const product: MineralProduct = {
  hs: '2504', label: 'Graphite, natural', usgs: 'Graphite (Natural)', official: 'Graphite; natural',
  importers: {
    AA: { y: 2025, usd: 100e6, t: 50_000, s: [['CN', 60e6, 30_000], ['MZ', 30e6, 15_000, 1]] },
    BB: { y: 2024, usd: 10e6, t: null, u: 12, s: [['CN', 9e6, null]] },
    CC: { y: 2025, usd: 20e6, t: 8000, e: 1, s: [['MZ', 20e6, 8000]] },
    CN: { y: 2025, usd: 40e6, t: 20_000, s: [['MZ', 40e6, 20_000]] },
  },
}
const usgs: UsgsFacts = { supplierOutput: ['Mine production 1.4 Mt in 2025, 78% of the world'], controls: [{ type: 'Export licensing requirement', what: 'Graphite (2023).' }], buyerOutput: c => (c === 'AA' ? ['Mine production 2 kt in 2025'] : []), source: 'USGS' }
const run = (cut?: number) => traceMineral(product, 'CN', c => c, usgs, 1, cut)

describe('traceMineral', () => {
  it('lists buyers by the amount bought, with its share of their imports, and leaves the supplier itself out', () => {
    const res = run()
    expect(res.rows.map(r => r.iso2)).toEqual(['AA', 'BB'])
    expect(res.rows.map(r => Math.round(r.share))).toEqual([60, 90])
    expect(res.below).toEqual(['CC'])
    expect(res.importers).toBe(3)
    // 69 of the 130 bought by AA, BB and CC; the supplier's own imports don't count
    expect(res.shared[0].text).toContain('2 importers bought US$69m from CN, 53%')
    expect(res.shared[0].year).toBe('2024–2025')
  })
  it('states what is missing only with an assumed cut, as an assumption, and never invents a weight', () => {
    expect(run().rows.every(r => r.lost === undefined)).toBe(true)
    const [a, b] = run(30).rows
    expect(a.lost).toEqual({ share: 18, usd: 18e6, tonnes: 9000 })
    expect(b.lost?.tonnes).toBeNull()
    expect(b.path[b.path.length - 1].text).toContain('US$2.7m a year missing')
    for (const r of [a, b]) expect(r.path.filter(s => s.kind === 'assumption')).toHaveLength(1)
  })
  it('caps a cut at 100% and ignores zero or negative ones', () => {
    expect(run(250).rows[0].lost?.usd).toBe(60e6)
    expect(run(0).rows[0].lost).toBeUndefined()
    expect(run(-5).rows[0].lost).toBeUndefined()
  })
  it('says when trade without a named country could hide more, and quotes USGS output and controls', () => {
    const res = run()
    expect(res.rows[1].path.some(s => /12% of the total has no named country/.test(s.text))).toBe(true)
    expect(res.rows[0].path.some(s => /own output: Mine production 2 kt/.test(s.text))).toBe(true)
    expect(res.shared.map(s => s.text).join(' ')).toMatch(/78% of the world.*export licensing requirement\. Graphite \(2023\)/)
    expect(res.shared.every(s => s.kind === 'assumption' || s.source)).toBe(true)
  })
  it('has no rows, not an error, for a supplier nobody lists', () => {
    const res = traceMineral(product, 'ZZ', c => c, usgs, 1, 30)
    expect(res.rows).toEqual([])
    expect(summarizeMineral(res)).toContain('Largest buyers: none')
  })
  it('summary carries amounts, the cut and the caveats', () => {
    const text = summarizeMineral(run(30))
    expect(text).toContain('AA (2025): US$60m, 30 kt, 60% of its imports; assumed cut removes US$18m / 9,000 t, 18% of its imports')
    expect(text).toContain('Most dependent by share: BB 90%, AA 60%')
    expect(text).toContain('[assumption]')
  })
})

it('formats money, weights and shares', () => {
  expect([fmtUsd(48.9e6), fmtUsd(1.25e9), fmtUsd(146.9e6), fmtUsd(12_000)]).toEqual(['US$49m', 'US$1.3bn', 'US$147m', 'US$12k'])
  expect([fmtTonnes(null), fmtTonnes(27_276, true)]).toEqual(['weight not reported', '27.3 kt (est.)'])
  expect([fmtPct(0.04), fmtPct(1.26), fmtPct(33.4)]).toEqual(['<0.1%', '1.3%', '33%'])
})
