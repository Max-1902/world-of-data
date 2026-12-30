import { describe, it, expect, vi, beforeEach } from 'vitest'
import { jsonResponse, mockFetch } from '../test/helpers'
import { exportControls, formatAmount, formatShare, formatUsgs, mineralLabel, parseMiningYear, usgsMinerals, usgsShare } from './minerals'

// invented figures: BGS's own may not be stored in the repo
const row = (iso2: string | null, commodity: string, quantity: number | null, over: Record<string, unknown> = {}) => ({
  properties: { year: '2024-01-01T00:00:00', country_iso2_code: iso2, bgs_commodity_trans: commodity, bgs_sub_commodity_trans: null, quantity, units: 'tonnes (metric)', concat_figure_notes_text: null, ...over },
})
const load = async () => { vi.resetModules(); return import('./minerals') }

describe('parseMiningYear', () => {
  it('converts units, keeps what the tonnes are of, and works out shares of listed output', () => {
    const y = parseMiningYear([
      row('AA', 'gold, mine', 3000, { units: 'kilograms', concat_figure_notes_text: 'Estimates.|Exports.' }),
      row('BB', 'gold, mine', 1000, { units: 'kilograms' }),
      row('AA', 'copper, mine', 10, { units: 'tonnes (metal content)' }),
      row('AA', 'natural gas', 2, { units: 'million cubic metres' }),
    ], 2024)
    const gold = y.byCountry.get('AA')!.find(r => r.label === 'Gold (mined)')!
    expect(gold).toMatchObject({ value: 3, unit: 't', share: 75, estimated: true, note: 'Exports.' })
    expect(y.byCountry.get('AA')!.find(r => r.commodity === 'copper, mine')!.content).toBe('metal content')
    expect(y.byCountry.get('AA')!.find(r => r.commodity === 'natural gas')).toMatchObject({ value: 2e6, unit: 'm3' })
  })

  it('adds up coal types into one row per country, so shares compare like with like', () => {
    const y = parseMiningYear([
      row('AA', 'coal', 60, { bgs_sub_commodity_trans: 'Bituminous' }), row('AA', 'coal', 15, { bgs_sub_commodity_trans: 'Lignite' }),
      row('BB', 'coal', 25, { bgs_sub_commodity_trans: 'Coal' }),
    ], 2024)
    expect(y.byCountry.get('AA')).toHaveLength(1)
    expect(y.byCountry.get('AA')![0]).toMatchObject({ label: 'Coal', value: 75, share: 75, note: 'Bituminous 60 t. Lignite 15 t.' })
  })

  it('gives no share where the list cannot stand for the world', () => {
    const y = parseMiningYear([row('TR', 'cement, finished', 5), row('TR', 'cement  clinker', 5), row('AU', 'lithium minerals', 5, { bgs_sub_commodity_trans: 'Spodumene' })], 2024)
    expect(y.rows.map(r => r.share)).toEqual([null, null, null])
  })

  it('drops nil, missing, unplaced and unreadable rows', () => {
    expect(parseMiningYear([row('AA', 'tin, mine', 0), row('AA', 'tin, mine', null), row(null, 'tin, mine', 5), row('AA', 'tin, mine', 5, { units: 'barrels' }), {}], 2024).rows).toEqual([])
  })
})

describe('BGS requests', () => {
  beforeEach(() => { vi.unstubAllGlobals() })
  const many = (n: number) => Array.from({ length: n }, (_, i) => row('AA', `mineral ${i}`, 1))
  const yearOf = (url: string) => Number(new URL(url).searchParams.get('year')?.slice(0, 4))

  it('uses the newest year with full coverage, and asks once per year', async () => {
    const f = mockFetch(url => jsonResponse({ features: yearOf(url) === 2025 ? many(3) : many(1600) }))
    const { fetchLatestMining } = await load()
    expect((await fetchLatestMining(new Date('2026-12-30')))?.year).toBe(2024)
    await fetchLatestMining(new Date('2026-12-30'))
    expect(f).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['an HTTP error', () => jsonResponse({}, { status: 500 })],
    ['a malformed body', () => jsonResponse({ code: 'x' })],
    ['a network failure', () => { throw new Error('offline') }],
  ])('returns null on %s, and tries again next time', async (_, reply) => {
    const f = mockFetch(reply)
    const { fetchLatestMining, fetchMineralHistory } = await load()
    expect(await fetchLatestMining(new Date('2026-12-30'))).toBeNull()
    expect(await fetchLatestMining(new Date('2026-12-30'))).toBeNull()
    expect(f).toHaveBeenCalledTimes(2)
    expect(await fetchMineralHistory({ iso2: 'AA', commodity: 'tin, mine', key: 'tin, mine||t|' })).toBeNull()
  })

  it('history: sums types per year, keeps a reported nil as zero and a missing figure as a gap', async () => {
    const at = (year: number, q: number | null, sub: string) => row('AA', 'coal', q, { year: `${year}-01-01T00:00:00`, bgs_sub_commodity_trans: sub })
    mockFetch(() => jsonResponse({ features: [at(2001, 4, 'Lignite'), at(2000, 1, 'Lignite'), at(2000, 2, 'Bituminous'), at(2002, 0, 'Lignite'), at(2003, null, 'Lignite')] }))
    const { fetchMineralHistory } = await load()
    const h = await fetchMineralHistory({ iso2: 'AA', commodity: 'coal', key: 'coal||t|' })
    expect(h!.map(p => [p.year, p.value])).toEqual([[2000, 3], [2001, 4], [2002, 0]])
  })
})

describe('USGS snapshot', () => {
  const find = (iso2: string, mineral: string) => usgsMinerals(iso2).find(m => m.mineral === mineral)!

  it('keeps output and reserves apart: Morocco leads phosphate reserves, not output', () => {
    const m = find('MA', 'Phosphate rock')
    expect(m.output[0].y['2024']).toBe(35_300_000)
    expect(m.reserves[0].y['2025']).toBe(50_000_000_000)
    expect(usgsShare(m.reserves[0], '2025')!).toBeGreaterThan(60)
    expect(usgsShare(m.output[0], '2025')!).toBeLessThan(20)
  })
  it('knows Australian lithium output, its basis and the U.S. critical flag', () => {
    const m = find('au', 'Lithium')
    expect(m.output[0].y).toEqual({ 2024: 82_700, 2025: 92_000 })
    expect(m).toMatchObject({ basis: 'lithium content', critical: true })
  })
  it('gives no share for a withheld figure', () => {
    const us = find('US', 'Lithium').output[0]
    expect(us.y['2024']).toBe('W')
    expect(usgsShare(us, '2024')).toBeNull()
  })
  it('lists export controls with their source, and nothing for an unknown country', () => {
    expect(exportControls('CD')[0]).toMatchObject({ type: 'Export quota', what: 'Cobalt (2025).' })
    expect(exportControls('CD')[0].url).toMatch(/^https:/)
    expect(usgsMinerals('ZZ')).toEqual([])
  })
})

describe('text', () => {
  it('amounts', () => {
    expect([0, 0.35, 12.34, 9_500, 186_352, 5_506_000, 4.76e9].map(v => formatAmount(v, 't'))).toEqual(['0', '350 kg', '12.3 t', '9,500 t', '186 kt', '5.5 Mt', '4.8 bn t'])
    expect(formatAmount(1.329e9, 'm3')).toBe('1.3 bn m³')
  })
  it('USGS codes are spelled out, never shown as zero', () => {
    expect(formatUsgs('W', 't')).toBe('withheld')
    expect(formatUsgs('>540000', 't')).toBe('>540 kt')
    expect(formatUsgs('Large', 't')).toBe('large')
    expect(formatUsgs(undefined, 't')).toBe('—')
  })
  it('shares and labels', () => {
    expect([null, 0.02, 3.14, 74.6].map(formatShare)).toEqual(['—', '<0.1%', '3.1%', '75%'])
    expect(mineralLabel('copper, mine', null)).toBe('Copper (mined)')
    expect(mineralLabel('cement  clinker', 'Cement, clinker')).toBe('Cement clinker')
    expect(mineralLabel('platinum group metals, mine', 'Iridium')).toBe('Platinum group metals (mined): iridium')
  })
})
