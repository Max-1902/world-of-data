import { describe, it, expect, vi, beforeEach } from 'vitest'
import { installLocalStorage } from '../test/helpers'
import type { ForecastRecord } from '../utils/forecastRecord'

const rec = (issued: string, last = 0.5, key = 'DE|g'): ForecastRecord => ({
  key, issued, model: 'ar', tail: [{ year: 2024, value: last }], points: [{ year: 2025, value: 1, lo: 0, hi: 2 }],
})
const load = async () => { vi.resetModules(); return import('./forecastLog') }

describe('forecastLog', () => {
  beforeEach(() => { installLocalStorage() })

  it('records the first view, then keeps one record while the inputs stay the same', async () => {
    const { remember, recordsFor } = await load()
    expect(remember(rec('2026-10-27'))).toEqual({ previous: null, since: '2026-10-27' })
    expect(remember(rec('2026-11-02'))).toEqual({ previous: null, since: '2026-10-27' })
    expect(recordsFor('DE|g')).toHaveLength(1)
  })
  it('adds a record when the inputs change and reports the earlier one as what changed', async () => {
    const { remember, recordsFor } = await load()
    remember(rec('2026-10-27'))
    const r = remember(rec('2027-05-01', 0.9))
    expect(r.previous?.issued).toBe('2026-10-27')
    expect(r.since).toBe('2027-05-01')
    // revisiting with the new inputs still compares against the last *different* record
    expect(remember(rec('2027-05-09', 0.9)).previous?.issued).toBe('2026-10-27')
    expect(recordsFor('DE|g')).toHaveLength(2)
  })
  it('keeps at most 60 records per series, dropping the oldest', async () => {
    const { remember, recordsFor } = await load()
    for (let i = 0; i < 63; i++) remember(rec(new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), i))
    expect(recordsFor('DE|g')).toHaveLength(60)
    expect(recordsFor('DE|g')[0].issued).toBe('2026-01-04')
  })
  it('works without storage: corrupt data reads as empty and a failed write is not an error', async () => {
    localStorage.setItem('ws-forecast-log', '{not json')
    const { recordsFor } = await load()
    expect(recordsFor('DE|g')).toEqual([])
    installLocalStorage({ throwOnSet: true })
    const { remember } = await load()
    expect(() => remember(rec('2026-10-27'))).not.toThrow()
  })

  it('exports and merges a record back without duplicates or changes to what is there', async () => {
    const { remember, exportLog, importLog, recordsFor } = await load()
    remember(rec('2026-10-27'))
    const file = exportLog('2026-12-23')
    expect(importLog(file)).toEqual({ added: 0, skipped: 0 })
    installLocalStorage()
    remember(rec('2026-11-05', 0.9))
    expect(importLog(file)).toEqual({ added: 1, skipped: 0 })
    expect(recordsFor('DE|g').map(r => r.issued)).toEqual(['2026-10-27', '2026-11-05'])
  })
  it('refuses foreign files, skips incomplete records, and does not claim success when storage fails', async () => {
    const { importLog, exportLog, remember } = await load()
    expect(() => importLog('{nope')).toThrow(/valid JSON/)
    expect(() => importLog('null')).toThrow(/not a forecast record/)
    expect(() => importLog('{"records":[]}')).toThrow(/not a forecast record/)
    expect(importLog(JSON.stringify({ format: 'world-of-data-forecasts', records: [{ key: 'DE|g' }] }))).toEqual({ added: 0, skipped: 1 })
    remember(rec('2026-10-27'))
    const file = exportLog()
    installLocalStorage({ throwOnSet: true })
    expect(() => importLog(file)).toThrow(/could not store/)
  })
})
