/**
 * Measured airspace baselines: how many airborne aircraft OpenSky normally shows inside each FIR box at each UTC hour.
 * Pure. Samples are recorded locally by scripts/record.ts (one per hour while the Mac is awake) and summarised into
 * src/data/airspace-baseline.json; nothing here is hand-set except the rules below.
 *
 * Rules, fixed 2026-12-23 before any sample was recorded:
 *  - a sample counts only if the whole feed had at least MIN_GLOBAL_FLIGHTS located aircraft (else it was partial)
 *  - one sample per UTC day and hour, from the last WINDOW_DAYS days
 *  - an hour has a baseline only with samples from at least MIN_DAYS different days
 *  - the baseline is the median; the lowest recorded count is kept with it, so "unusually low" can mean lower than
 *    anything recorded and not just lower than typical
 * Weekdays and weekends are pooled: splitting them would need far more days, and the lowest count covers the quieter ones.
 */
export const MIN_GLOBAL_FLIGHTS = 1000
export const WINDOW_DAYS = 60
export const MIN_DAYS = 14

export interface AirspaceSample {
  /** UTC hour, '2026-12-23T21' */
  hour: string
  /** located airborne aircraft worldwide in the same response */
  located: number
  /** FIR ICAO code → aircraft inside its box */
  counts: Record<string, number>
}

/** days sampled, median, lowest */
export type HourBaseline = [days: number, median: number, min: number]
export interface AirspaceBaseline {
  source: string
  /** first and last sample used, null before any exist */
  from: string | null
  to: string | null
  samples: number
  /** ICAO → 24 entries by UTC hour; null = no sample at that hour yet */
  firs: Record<string, (HourBaseline | null)[]>
}

export const BASELINE_SOURCE = 'OpenSky Network aircraft counts recorded hourly by scripts/record.ts'

/** The two characters after the T of '2026-12-23T21'. */
const hourOf = (h: string) => Number(h.slice(11, 13))
const isSample = (s: unknown): s is AirspaceSample => {
  const x = s as AirspaceSample | null
  return !!x && typeof x.hour === 'string' && /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3])$/.test(x.hour) && Number.isFinite(x.located) && !!x.counts && typeof x.counts === 'object'
}

function median(v: number[]): number {
  const s = [...v].sort((a, b) => a - b), m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** Aircraft inside each box (edges included), from one feed response. */
export function countByFir(
  flights: readonly { latitude: number | null; longitude: number | null }[],
  firs: readonly { icao: string; minLat: number; maxLat: number; minLng: number; maxLng: number }[],
): Record<string, number> {
  return Object.fromEntries(firs.map(f => [f.icao, flights.filter(p =>
    p.latitude != null && p.longitude != null && p.latitude >= f.minLat && p.latitude <= f.maxLat && p.longitude >= f.minLng && p.longitude <= f.maxLng).length]))
}

/** Summarise recorded samples, as of `now` (ms). */
export function buildBaseline(samples: readonly unknown[], now: number): AirspaceBaseline {
  const oldest = new Date(now - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 13)
  // one per hour: the first recorded wins, so re-running the recorder cannot weight an hour twice
  const byHour = new Map<string, AirspaceSample>()
  for (const s of samples) if (isSample(s) && s.located >= MIN_GLOBAL_FLIGHTS && s.hour >= oldest && !byHour.has(s.hour)) byHour.set(s.hour, s)
  const used = [...byHour.values()].sort((a, b) => a.hour.localeCompare(b.hour))
  const firs: AirspaceBaseline['firs'] = {}
  for (const icao of [...new Set(used.flatMap(s => Object.keys(s.counts)))].sort()) {
    firs[icao] = Array.from({ length: 24 }, (_, h) => {
      const v = used.filter(s => hourOf(s.hour) === h).map(s => s.counts[icao]).filter(n => Number.isFinite(n))
      return v.length ? [v.length, median(v), Math.min(...v)] : null
    })
  }
  return { source: BASELINE_SOURCE, from: used[0]?.hour ?? null, to: used[used.length - 1]?.hour ?? null, samples: used.length, firs }
}
