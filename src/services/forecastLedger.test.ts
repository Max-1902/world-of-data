import { describe, it, expect, vi } from 'vitest'
import { jsonResponse, mockFetch } from '../test/helpers'
import { appendToLedger, type ForecastRecord } from '../utils/forecastRecord'

const rec = (issued: string, last = 0.5, key = 'DE|g'): ForecastRecord => ({ key, issued, model: 'ar', tail: [{ year: 2024, value: last }], points: [{ year: 2025, value: 1, lo: 0, hi: 2 }] })
const load = async () => { vi.resetModules(); return import('./forecastLedger') }

describe('fetchLedger', () => {
  it('reads the committed ledger once and drops malformed records', async () => {
    const fn = mockFetch(() => jsonResponse({ started: '2026-12-23', records: [rec('2026-12-23'), { key: 'DE|g' }] }))
    const { fetchLedger } = await load()
    expect((await fetchLedger())!.records).toHaveLength(1)
    await fetchLedger()
    expect(fn).toHaveBeenCalledTimes(1)
  })
  it('returns null on HTTP errors, bad payloads and network failure, and tries again', async () => {
    for (const bad of [() => jsonResponse({}, { status: 404 }), () => jsonResponse({ records: 'x' }), () => { throw new Error('offline') }]) {
      mockFetch(bad)
      const { fetchLedger } = await load()
      expect(await fetchLedger()).toBeNull()
      mockFetch(() => jsonResponse({ started: '2026-12-23', records: [] }))
      expect(await fetchLedger()).toEqual({ started: '2026-12-23', records: [] })
    }
  })
})

describe('appendToLedger', () => {
  it('adds only records whose inputs changed and keeps every earlier one untouched', () => {
    const first = appendToLedger({ started: '2026-12-23', records: [] }, [rec('2026-12-23'), rec('2026-12-23', 0.5, 'FR|g')])
    expect(first.added).toBe(2)
    expect(appendToLedger(first.ledger, [rec('2026-12-24')]).added).toBe(0)
    const next = appendToLedger(first.ledger, [rec('2027-04-01', 0.9)])
    expect(next.added).toBe(1)
    expect(next.ledger.records.slice(0, 2)).toEqual(first.ledger.records)
  })
})
