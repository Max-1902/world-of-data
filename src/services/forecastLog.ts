/**
 * The forecasts this browser has shown, per country × series (localStorage `ws-forecast-log`), so the Predictions
 * panel can say what changed since an earlier visit and score forecasts once their year's figure is published.
 * Per-device: nothing leaves the browser unless the user exports it (exportLog), and importLog merges such a file
 * back in, here or on another device.
 */
import { isForecastRecord, mergeRecords, sameInputs, type ForecastRecord } from '../utils/forecastRecord'

const KEY = 'ws-forecast-log'
/** a series gains a few records a year (new or revised data, two IMF editions), so this holds a decade or more */
const PER_SERIES = 60
const MAX_SERIES = 300

type Log = Record<string, ForecastRecord[]>

function read(): Log {
  try {
    const raw = localStorage.getItem(KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Log : {}
  } catch { return {} }
}

function write(log: Log) {
  try { localStorage.setItem(KEY, JSON.stringify(log)) } catch { /* storage full or blocked: the panel still works, just without memory */ }
}

/** Every record for one country × series, oldest first. */
export function recordsFor(key: string): ForecastRecord[] {
  const list = read()[key]
  return Array.isArray(list) ? list.filter(r => r && r.key === key && Array.isArray(r.tail) && Array.isArray(r.points)) : []
}

/**
 * Records `rec` unless the latest record already has the same inputs. Returns the latest record with *different*
 * inputs from before this call (what "changed since" compares against), and the day the current inputs were first seen.
 */
export function remember(rec: ForecastRecord): { previous: ForecastRecord | null; since: string } {
  const log = read()
  const list = recordsFor(rec.key)
  const latest = list[list.length - 1]
  if (latest && sameInputs(latest, rec)) {
    const earlier = [...list].reverse().find(r => !sameInputs(r, rec)) ?? null
    return { previous: earlier, since: latest.issued }
  }
  const next = [...list, rec].slice(-PER_SERIES)
  log[rec.key] = next
  const keys = Object.keys(log)
  if (keys.length > MAX_SERIES) {
    // drop the series looked at longest ago
    const lastIssued = (k: string) => log[k][log[k].length - 1]?.issued ?? ''
    const byAge = keys.sort((a, b) => lastIssued(a).localeCompare(lastIssued(b)))
    for (const k of byAge.slice(0, keys.length - MAX_SERIES)) delete log[k]
  }
  write(log)
  return { previous: latest ?? null, since: rec.issued }
}

const FORMAT = 'world-of-data-forecasts'

/** Everything recorded on this device, as a JSON file's text. */
export function exportLog(exported = new Date().toISOString()): string {
  return JSON.stringify({ format: FORMAT, version: 1, exported, records: Object.values(read()).flat().filter(isForecastRecord) }, null, 1)
}

/**
 * Merges an exported file into this device's record; nothing already here is changed. Throws a readable error when the
 * file is not one of ours or the browser can't store it, so a failed import never looks like a successful one.
 */
export function importLog(text: string): { added: number; skipped: number } {
  let data: { format?: unknown; records?: unknown } | null
  try { data = JSON.parse(text) } catch { throw new Error('This file is not valid JSON.') }
  if (data?.format !== FORMAT || !Array.isArray(data.records)) throw new Error('This is not a forecast record exported from World of Data.')
  const good = data.records.filter(isForecastRecord)
  const log = read()
  const count = () => Object.values(log).reduce((n, l) => n + l.length, 0)
  const before = count()
  for (const key of new Set(good.map(r => r.key))) log[key] = mergeRecords(log[key] ?? [], good.filter(r => r.key === key)).slice(-PER_SERIES)
  if (Object.keys(log).length > MAX_SERIES) throw new Error(`The merged record would hold more than ${MAX_SERIES} series, so nothing was imported.`)
  try { localStorage.setItem(KEY, JSON.stringify(log)) } catch { throw new Error('The browser could not store the record, so nothing was imported.') }
  return { added: count() - before, skipped: data.records.length - good.length }
}
