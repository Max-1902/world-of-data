/**
 * Airspace traffic monitor (not a NOTAM feed).
 * Compares the live OpenSky aircraft count inside rough FIR boxes with what was measured there at the same UTC hour
 * (utils/airspaceBaseline.ts) and flags unusually low traffic. It cannot detect a closure: a low ADS-B count looks the
 * same whether the airspace is shut or receivers dropped out. The boxes are rough rectangles, not official FIR
 * boundaries, so this is an anomaly signal, not a NOTAM (see DATA_PROVENANCE.md). An hour without enough recorded days
 * is "not assessed": there is no hand-set fallback.
 *
 * Data: OpenSky flight states (already polled by useFlights hook)
 * No NOTAM API is used, so nothing here is an official restriction.
 */

import measured from '../data/airspace-baseline.json'
import { MIN_DAYS, MIN_GLOBAL_FLIGHTS, countByFir, type AirspaceBaseline } from '../utils/airspaceBaseline'

export { MIN_GLOBAL_FLIGHTS }
export const AIRSPACE_BASELINE = measured as unknown as AirspaceBaseline

export interface FIRRegion {
  icao:     string   // ICAO FIR identifier
  name:     string
  country:  string
  minLat:   number
  maxLat:   number
  minLng:   number
  maxLng:   number
  lat:      number   // centroid for map marker
  lng:      number
}

// Major Flight Information Regions with rough geographic bounds
export const FIR_REGIONS: FIRRegion[] = [
  // ── Middle East (high sensitivity — conflict zone) ────────────────────────
  { icao:'OIIX', name:'Tehran FIR',          country:'Iran',         minLat:25, maxLat:39, minLng:44, maxLng:63, lat:32.4, lng:53.7 },
  { icao:'LLLL', name:'Tel Aviv FIR',         country:'Israel',       minLat:29, maxLat:33, minLng:34, maxLng:36, lat:31.8, lng:35.0 },
  { icao:'OLBB', name:'Beirut FIR',           country:'Lebanon',      minLat:33, maxLat:34.5,minLng:35, maxLng:37, lat:33.8, lng:36.0 },
  { icao:'OSTT', name:'Damascus FIR',         country:'Syria',        minLat:32, maxLat:37, minLng:36, maxLng:42, lat:34.8, lng:38.9 },
  { icao:'ORBB', name:'Baghdad FIR',          country:'Iraq',         minLat:29, maxLat:38, minLng:38, maxLng:48, lat:33.3, lng:44.4 },
  { icao:'OJAC', name:'Amman FIR',            country:'Jordan',       minLat:29, maxLat:33, minLng:35, maxLng:39, lat:31.9, lng:36.9 },
  { icao:'OEJD', name:'Jeddah FIR',           country:'Saudi Arabia', minLat:16, maxLat:32, minLng:36, maxLng:56, lat:24.7, lng:46.7 },
  { icao:'OYSC', name:'Sana\'a FIR',          country:'Yemen',        minLat:12, maxLat:20, minLng:42, maxLng:54, lat:15.6, lng:48.2 },
  { icao:'OMAE', name:'Emirates FIR',         country:'UAE',          minLat:22, maxLat:27, minLng:51, maxLng:60, lat:24.5, lng:54.4 },
  { icao:'OBBB', name:'Bahrain FIR',          country:'Bahrain',      minLat:22, maxLat:27, minLng:47, maxLng:55, lat:26.2, lng:50.6 },
  { icao:'OOMM', name:'Muscat FIR',           country:'Oman',         minLat:16, maxLat:26, minLng:52, maxLng:60, lat:23.6, lng:57.5 },
  { icao:'OTBD', name:'Doha FIR',             country:'Qatar',        minLat:24, maxLat:26.5,minLng:50, maxLng:52.5,lat:25.3, lng:51.5 },
  { icao:'OKAC', name:'Kuwait FIR',           country:'Kuwait',       minLat:28, maxLat:30.5,minLng:46, maxLng:50, lat:29.4, lng:47.9 },
  // ── Eastern Europe / Ukraine ──────────────────────────────────────────────
  { icao:'UKBV', name:'Kyiv FIR',             country:'Ukraine',      minLat:44, maxLat:53, minLng:22, maxLng:40, lat:49.0, lng:31.5 },
  { icao:'URRV', name:'Rostov FIR',           country:'Russia',       minLat:44, maxLat:52, minLng:36, maxLng:49, lat:47.5, lng:41.5 },
  { icao:'LKAA', name:'Prague FIR',           country:'Czechia',      minLat:49, maxLat:52, minLng:12, maxLng:18, lat:50.1, lng:14.4 },
  // ── East Asia ─────────────────────────────────────────────────────────────
  { icao:'ZSHA', name:'Shanghai FIR',         country:'China',        minLat:23, maxLat:35, minLng:117,maxLng:131,lat:31.2, lng:121.5 },
  { icao:'ZBPE', name:'Beijing FIR',          country:'China',        minLat:35, maxLat:43, minLng:111,maxLng:123,lat:39.9, lng:116.4 },
  { icao:'RKRR', name:'Incheon FIR',          country:'S.Korea',      minLat:32, maxLat:40, minLng:124,maxLng:132,lat:37.5, lng:127.0 },
  { icao:'RJJJ', name:'Fukuoka FIR',          country:'Japan',        minLat:24, maxLat:35, minLng:124,maxLng:136,lat:33.6, lng:130.4 },
  { icao:'ZYSH', name:'Shenyang FIR',         country:'China',        minLat:38, maxLat:48, minLng:116,maxLng:134,lat:41.8, lng:123.4 },
  // ── South/Central Asia ────────────────────────────────────────────────────
  { icao:'OPKR', name:'Karachi FIR',          country:'Pakistan',     minLat:22, maxLat:30, minLng:60, maxLng:74, lat:24.9, lng:67.1 },
  { icao:'OPLR', name:'Lahore FIR',           country:'Pakistan',     minLat:28, maxLat:38, minLng:68, maxLng:78, lat:31.5, lng:74.3 },
  { icao:'VIDF', name:'Delhi FIR',            country:'India',        minLat:24, maxLat:34, minLng:68, maxLng:82, lat:28.6, lng:77.2 },
  // ── Europe (high traffic) ─────────────────────────────────────────────────
  { icao:'EGTT', name:'London FIR',           country:'UK',           minLat:49, maxLat:55, minLng:-8,  maxLng:2,  lat:51.5, lng:-0.1 },
  { icao:'LFBB', name:'Bordeaux FIR',         country:'France',       minLat:43, maxLat:49, minLng:-5,  maxLng:3,  lat:44.8, lng:-0.6 },
  { icao:'EDGG', name:'Langen FIR',           country:'Germany',      minLat:47, maxLat:53, minLng:6,   maxLng:15, lat:50.0, lng:9.0  },
  // ── Africa ────────────────────────────────────────────────────────────────
  { icao:'HAAB', name:'Addis Ababa FIR',      country:'Ethiopia',     minLat:3,  maxLat:15, minLng:33,  maxLng:48, lat:9.0,  lng:40.0 },
  { icao:'DNKK', name:'Kano FIR',             country:'Nigeria',      minLat:4,  maxLat:14, minLng:3,   maxLng:15, lat:12.0, lng:8.5  },
  // ── Americas ──────────────────────────────────────────────────────────────
  { icao:'KZNY', name:'New York Oceanic FIR', country:'US',           minLat:28, maxLat:46, minLng:-75, maxLng:-50,lat:37.0, lng:-62.0},
  { icao:'KZLA', name:'Los Angeles FIR',      country:'US',           minLat:30, maxLat:42, minLng:-125,maxLng:-113,lat:34.0, lng:-118.0},
]

/** A usual count below this is too small to tell "unusually low" from noise. */
export const MIN_MEDIAN = 5
/** Share below the median from which traffic is low / very low; it must also be below every count recorded at that hour. */
export const LOW_DROP = 50
export const VERY_LOW_DROP = 85

export type NOTAMSeverity = 'warning' | 'info'
export type NOTAMType = 'VERY_LOW_TRAFFIC' | 'LOW_TRAFFIC'

export interface NOTAMAlert {
  id:         string
  icao:       string
  region:     string
  country:    string
  type:       NOTAMType
  severity:   NOTAMSeverity
  message:    string
  liveCount:  number
  baseline:   number
  dropPct:    number   // 0-100%, how much below the measured median
  lat:        number
  lng:        number
  detectedAt: number   // ms timestamp
}

/**
 * normal / low / very_low: traffic compared with the measured baseline for this UTC hour. not_assessed: too few recorded
 * days at this hour, or too little traffic there to compare. no_data: the flight feed was empty or partial.
 * There is deliberately no "closed": a low ADS-B count cannot tell a closure from missing receiver coverage.
 */
export type FIRTrafficStatus = 'normal' | 'low' | 'very_low' | 'not_assessed' | 'no_data'

export interface FIRStatus {
  icao:      string
  region:    string
  country:   string
  status:    FIRTrafficStatus
  /** why the status is what it is, in one line, for the UI */
  reason:    string
  liveCount: number
  /** measured median at this UTC hour, null until enough days are recorded */
  baseline:  number | null
  lat:       number
  lng:       number
}

export const FIR_STATUS_LABEL: Record<FIRTrafficStatus, string> = {
  normal: 'Normal', low: 'Low traffic', very_low: 'Very low traffic', not_assessed: 'Not assessed', no_data: 'No data',
}

export function analyzeAirspace(
  flights: { latitude: number | null; longitude: number | null }[],
  now = Date.now(),
  baseline: AirspaceBaseline = AIRSPACE_BASELINE,
): { alerts: NOTAMAlert[]; statuses: FIRStatus[]; feedOk: boolean } {
  const alerts: NOTAMAlert[] = []
  const statuses: FIRStatus[] = []
  const located = flights.filter(f => f.latitude != null && f.longitude != null).length
  const feedOk = located >= MIN_GLOBAL_FLIGHTS
  const counts = countByFir(flights, FIR_REGIONS)
  const hour = new Date(now).getUTCHours()
  const at = `${String(hour).padStart(2, '0')}:00 UTC`

  for (const fir of FIR_REGIONS) {
    const count = counts[fir.icao]
    const [days, median, min] = baseline.firs[fir.icao]?.[hour] ?? [0, 0, 0]
    const ready = days >= MIN_DAYS
    const base = { icao: fir.icao, region: fir.name, country: fir.country, liveCount: count, baseline: ready ? median : null, lat: fir.lat, lng: fir.lng }

    if (!feedOk) {
      statuses.push({ ...base, status: 'no_data', reason: `flight feed empty or partial (${located.toLocaleString('en-US')} aircraft worldwide)` })
      continue
    }
    if (!ready) {
      statuses.push({ ...base, status: 'not_assessed', reason: `baseline still being measured: ${days} of ${MIN_DAYS} days recorded at ${at}` })
      continue
    }
    if (median < MIN_MEDIAN) {
      statuses.push({ ...base, status: 'not_assessed', reason: `usually only ${median} aircraft at ${at} (${days} days recorded): too few to compare` })
      continue
    }

    const drop = Math.round((1 - count / median) * 100)
    const status: FIRTrafficStatus = count >= min ? 'normal' : drop >= VERY_LOW_DROP ? 'very_low' : drop >= LOW_DROP ? 'low' : 'normal'
    statuses.push({ ...base, status, reason: `${count} aircraft vs a measured median of ${median} at ${at} (${days} days, lowest ${min})` })
    if (status === 'normal') continue

    alerts.push({
      id:         `${fir.icao}-${now}`,
      icao:       fir.icao,
      region:     fir.name,
      country:    fir.country,
      type:       status === 'very_low' ? 'VERY_LOW_TRAFFIC' : 'LOW_TRAFFIC',
      severity:   status === 'very_low' ? 'warning' : 'info',
      message:    `${fir.name}: ${count} aircraft seen by OpenSky, ${drop}% below the measured median of ${median} at ${at} and below the lowest count recorded then (${min}, over ${days} days). Unverified: lost receiver coverage or a real restriction can each cause this.`,
      liveCount:  count,
      baseline:   median,
      dropPct:    drop,
      lat:        fir.lat,
      lng:        fir.lng,
      detectedAt: now,
    })
  }

  const SEV_RANK: Record<NOTAMSeverity, number> = { warning: 0, info: 1 }
  alerts.sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity] || b.dropPct - a.dropPct)

  return { alerts, statuses, feedOk }
}

/** How far the measuring has got, in one line for the panel. */
export function baselineProgress(b: AirspaceBaseline = AIRSPACE_BASELINE): string {
  if (!b.samples) return 'No baseline recorded yet, so no FIR is assessed.'
  const cells = Object.values(b.firs).flat()
  const ready = cells.filter(c => c && c[0] >= MIN_DAYS).length
  return `Baseline: ${b.samples} hourly samples, ${b.from!.slice(0, 10)} to ${b.to!.slice(0, 10)}; ${Math.round(ready / (FIR_REGIONS.length * 24) * 100)}% of FIR-hours have the ${MIN_DAYS} days needed.`
}
