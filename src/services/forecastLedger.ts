/**
 * The committed forecast ledger (public/data/forecast-ledger.json): the G20 headline forecasts recorded by
 * scripts/record.ts whether or not anyone opened the app. Read once per session.
 */
import { isForecastRecord, type ForecastLedger } from '../utils/forecastRecord'

let pending: Promise<ForecastLedger | null> | null = null

/** The ledger, or null when it can't be loaded (tried again on the next call). */
export function fetchLedger(): Promise<ForecastLedger | null> {
  pending ??= (async () => {
    try {
      const res = await fetch('/data/forecast-ledger.json', { signal: AbortSignal.timeout(15_000) })
      if (!res.ok) return null
      const d = await res.json() as Partial<ForecastLedger> | null
      if (!d || typeof d.started !== 'string' || !Array.isArray(d.records)) return null
      return { started: d.started, records: d.records.filter(isForecastRecord) }
    } catch { return null }
  })().then(l => { if (!l) pending = null; return l })
  return pending
}
