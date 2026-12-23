import { describe, it, expect } from 'vitest'
import { AIRSPACE_BASELINE, FIR_REGIONS, MIN_GLOBAL_FLIGHTS, analyzeAirspace, baselineProgress } from './notam'
import { MIN_DAYS, type AirspaceBaseline, type HourBaseline } from '../utils/airspaceBaseline'

const NOW = Date.UTC(2026, 9, 15, 9, 0)
const tehran = FIR_REGIONS.find(f => f.icao === 'OIIX')!
const at = (n: number, lat: number, lng: number) => Array.from({ length: n }, () => ({ latitude: lat, longitude: lng }))
/** A healthy global feed: enough aircraft parked in the South Pacific, outside every FIR box. */
const background = at(MIN_GLOBAL_FLIGHTS, -60, -150)
/** Tehran measured at 09:00 UTC only. */
const measured = (cell: HourBaseline | null): AirspaceBaseline => ({
  source: 't', from: '2026-10-01T00', to: '2026-10-14T23', samples: 300,
  firs: { OIIX: Array.from({ length: 24 }, (_, h) => (h === 9 ? cell : null)) },
})
const usual = measured([20, 30, 18])
const forTehran = (n: number, base = usual, now = NOW) => {
  const { alerts, statuses } = analyzeAirspace([...background, ...at(n, 32, 53)], now, base)
  return { alert: alerts.find(a => a.icao === 'OIIX'), status: statuses.find(s => s.icao === 'OIIX')! }
}

describe('analyzeAirspace: what is not an airspace event', () => {
  it('an empty or partial flight feed is "no data" for every FIR, with no alerts (regression: it read as 29 closures)', () => {
    for (const feed of [[], at(MIN_GLOBAL_FLIGHTS - 1, -60, -150)]) {
      const { alerts, statuses, feedOk } = analyzeAirspace(feed, NOW, usual)
      expect(feedOk).toBe(false)
      expect(alerts).toEqual([])
      expect(statuses.every(s => s.status === 'no_data')).toBe(true)
    }
  })
  it('assesses nothing without a measured baseline, and says how far the measuring has got', () => {
    const none = forTehran(0, measured(null))
    expect(none.status).toMatchObject({ status: 'not_assessed', baseline: null })
    expect(none.alert).toBeUndefined()
    const few = forTehran(0, measured([MIN_DAYS - 1, 30, 18]))
    expect(few.status.status).toBe('not_assessed')
    expect(few.status.reason).toContain(`${MIN_DAYS - 1} of ${MIN_DAYS} days recorded at 09:00 UTC`)
  })
  it('uses the baseline of the current UTC hour only', () => {
    expect(forTehran(0, usual, NOW + 3_600_000).status.status).toBe('not_assessed')
  })
  it('does not compare where there is hardly any traffic to begin with', () => {
    const { alert, status } = forTehran(0, measured([20, 3, 0]))
    expect(status.status).toBe('not_assessed')
    expect(alert).toBeUndefined()
  })
})

describe('analyzeAirspace: thresholds', () => {
  it('reports a status for every FIR', () => {
    expect(analyzeAirspace(background, NOW, usual).statuses.map(s => s.icao)).toEqual(FIR_REGIONS.map(f => f.icao))
  })
  it('is normal at or above the median, and at a drop under 50%', () => {
    for (const n of [200, 30, 17]) expect(forTehran(n).status.status).toBe('normal')
  })
  it('is low from a 50% drop and very low from 85%, never critical, never "closed"', () => {
    const low = forTehran(15).alert!
    expect(low).toMatchObject({ severity: 'info', type: 'LOW_TRAFFIC', dropPct: 50, liveCount: 15, baseline: 30, detectedAt: NOW, id: `OIIX-${NOW}` })
    const very = forTehran(4).alert!
    expect(very).toMatchObject({ severity: 'warning', type: 'VERY_LOW_TRAFFIC', dropPct: 87 })
    for (const a of [low, very]) { expect(a.message).toMatch(/unverified/i); expect(a.message).not.toMatch(/closed|closure/i) }
  })
  it('is normal when a count this low has been recorded at this hour before', () => {
    expect(forTehran(4, measured([20, 30, 4])).status.status).toBe('normal')
    expect(forTehran(3, measured([20, 30, 4])).status.status).toBe('very_low')
  })
  it('only counts aircraft inside the box (inclusive) and ignores null positions', () => {
    const { statuses } = analyzeAirspace([
      ...background,
      { latitude: tehran.minLat, longitude: tehran.minLng }, { latitude: tehran.maxLat, longitude: tehran.maxLng },
      { latitude: tehran.maxLat + 0.01, longitude: tehran.maxLng }, { latitude: null, longitude: 50 }, { latitude: 30, longitude: null },
    ], NOW, usual)
    expect(statuses.find(s => s.icao === 'OIIX')!.liveCount).toBe(2)
  })
  it('sorts alerts by severity, then by larger drop', () => {
    const all: AirspaceBaseline = { ...usual, firs: Object.fromEntries(FIR_REGIONS.map(f => [f.icao, Array.from({ length: 24 }, () => [20, 30, 25] as HourBaseline)])) }
    const { alerts } = analyzeAirspace([...background, ...at(12, 32, 53)], NOW, all)
    expect(alerts.length).toBe(FIR_REGIONS.length)
    // the Tehran point also lies in overlapping boxes, so a few FIRs are "low" and the rest "very low"
    const firstInfo = alerts.findIndex(a => a.severity === 'info')
    expect(firstInfo).toBeGreaterThan(0)
    expect(alerts.slice(firstInfo).every(a => a.severity === 'info')).toBe(true)
    expect(alerts.find(a => a.icao === 'OIIX')?.severity).toBe('info')
    for (const part of [alerts.slice(0, firstInfo), alerts.slice(firstInfo)]) expect(part.map(a => a.dropPct)).toEqual(part.map(a => a.dropPct).sort((x, y) => y - x))
  })
})

describe('the committed baseline and FIR data', () => {
  it('covers only known FIRs, 24 hours each, with consistent figures', () => {
    const known = new Set(FIR_REGIONS.map(f => f.icao))
    for (const [icao, hours] of Object.entries(AIRSPACE_BASELINE.firs)) {
      expect(known.has(icao), icao).toBe(true)
      expect(hours, icao).toHaveLength(24)
      for (const h of hours) if (h) { expect(h[0]).toBeGreaterThan(0); expect(h[2]).toBeLessThanOrEqual(h[1]) }
    }
    expect(baselineProgress(AIRSPACE_BASELINE).length).toBeGreaterThan(0)
    expect(baselineProgress({ ...usual, samples: 0, from: null, to: null, firs: {} })).toMatch(/No baseline recorded yet/)
  })
  it('has unique ICAO codes, non-inverted boxes and markers inside them', () => {
    expect(new Set(FIR_REGIONS.map(f => f.icao)).size).toBe(FIR_REGIONS.length)
    for (const f of FIR_REGIONS) {
      expect(f.icao, f.name).toMatch(/^[A-Z]{4}$/)
      expect(f.lat > f.minLat && f.lat < f.maxLat && f.lng > f.minLng && f.lng < f.maxLng, f.name).toBe(true)
    }
  })
})
