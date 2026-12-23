import { describe, it, expect, vi } from 'vitest'
import { jsonResponse, mockFetch } from '../test/helpers'

const stat = (periods: string[], values: number[], updated = '2026-10-27T11:00:00+0100') => ({
  updated, value: Object.fromEntries(values.map((v, i) => [String(i), v])),
  dimension: { time: { category: { index: Object.fromEntries(periods.map((p, i) => [p, i])) } } },
})
const load = async () => { vi.resetModules(); return import('./eurostatNowcast') }

describe('fetchNowcastData', () => {
  it('reads GDP and industrial production for one economy, with Eurostat\'s update stamps, and caches them', async () => {
    const fn = mockFetch(url => url.includes('namq_10_gdp') ? jsonResponse(stat(['2026-Q1', '2026-Q2'], [0.4, 0.3])) : jsonResponse(stat(['2026-07', '2026-08'], [90.3, 90.7])))
    const { fetchNowcastData } = await load()
    const d = await fetchNowcastData('DE')
    expect([...d.gdp]).toEqual([['2026-Q1', 0.4], ['2026-Q2', 0.3]])
    expect(d.ip.get('2026-08')).toBe(90.7)
    expect(d.updated.gdp).toContain('2026-10-27')
    for (const [u] of fn.mock.calls) expect(String(u)).toMatch(/geo=DE&/)
    await fetchNowcastData('DE')
    expect(fn).toHaveBeenCalledTimes(2)
  })
  it('rejects on HTTP errors and unexpected payloads, and retries on the next call', async () => {
    mockFetch(() => jsonResponse({}, { status: 503 }))
    let m = await load()
    await expect(m.fetchNowcastData('FR')).rejects.toThrow('Eurostat HTTP 503')
    mockFetch(() => jsonResponse({ error: { label: 'bad' } }))
    m = await load()
    await expect(m.fetchNowcastData('FR')).rejects.toThrow('Unexpected Eurostat response shape')
  })
  it('lists the 27 EU members from Eurostat and the 13 protocol economies from the OECD', async () => {
    const { NOWCAST_ECONOMIES, nowcastEconomy } = await load()
    expect(NOWCAST_ECONOMIES.filter(e => e.source === 'Eurostat')).toHaveLength(27)
    expect(NOWCAST_ECONOMIES.filter(e => e.source === 'OECD').map(e => e.geo).sort()).toEqual(['BR', 'CA', 'CL', 'CO', 'GB', 'IL', 'IN', 'JP', 'KR', 'MX', 'NO', 'TR', 'US'])
    expect(nowcastEconomy('GR')?.geo).toBe('EL')   // Greece is EL at Eurostat
    expect(nowcastEconomy('CN')).toBeNull()
  })
})

describe('OECD economies', () => {
  const csv = (rows: [string, string][]) => ['REF_AREA,TIME_PERIOD,OBS_VALUE,OBS_STATUS', ...rows.map(([t, v]) => `USA,${t},${v},A`)].join('\n')
  it('reads both series in time order, skipping blanks', async () => {
    const fn = mockFetch(url => new Response(url.includes('DF_QNA') ? csv([['2026-Q2', '0.55'], ['2026-Q1', '0.4'], ['2026-Q3', '']]) : csv([['2026-08', '101.5'], ['2026-07', '101']])))
    const { fetchNowcastData } = await load()
    const d = await fetchNowcastData('US')
    expect([...d.gdp]).toEqual([['2026-Q1', 0.4], ['2026-Q2', 0.55]])
    expect([...d.ip.keys()]).toEqual(['2026-07', '2026-08'])
    expect(d.source).toBe('OECD')
    for (const [u] of fn.mock.calls) expect(String(u)).toContain('USA')
  })
  it('rejects on the request limit, HTTP errors, a wrong shape and more than one series', async () => {
    const { fetchNowcastData, parseOecdCsv } = await load()
    mockFetch(() => new Response('', { status: 429 }))
    await expect(fetchNowcastData('JP')).rejects.toThrow(/hourly request limit/)
    mockFetch(() => new Response('', { status: 500 }))
    await expect(fetchNowcastData('JP')).rejects.toThrow('OECD HTTP 500')
    expect(() => parseOecdCsv('<html>')).toThrow(/response shape/)
    expect(() => parseOecdCsv(csv([['2026-07', '1'], ['2026-07', '2']]))).toThrow(/more than one series/)
  })
})
