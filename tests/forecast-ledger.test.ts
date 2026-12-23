import fs from 'node:fs'
import { describe, it, expect } from 'vitest'
import { isForecastRecord, mergeRecords, type ForecastLedger } from '../src/utils/forecastRecord'

describe('forecast ledger', () => {
  it('the committed file holds complete, uniquely keyed records from its start date on', () => {
    const l = JSON.parse(fs.readFileSync('public/data/forecast-ledger.json', 'utf8')) as ForecastLedger
    expect(l.records.length).toBeGreaterThan(0)
    expect(l.records.every(isForecastRecord)).toBe(true)
    expect(l.records.every(r => r.issued >= l.started)).toBe(true)
    expect(mergeRecords(l.records)).toHaveLength(l.records.length)
  })
})
