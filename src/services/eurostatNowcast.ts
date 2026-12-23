/**
 * The two series the GDP nowcast (utils/nowcast.ts) reads, for one economy: quarterly real GDP growth and monthly
 * industrial production. EU members come from Eurostat (namq_10_gdp, sts_inpr_m), the others from the OECD's SDMX API.
 * Both are free, keyless and CORS-enabled. Cached per economy for an hour; concurrent calls share one request.
 * Which non-EU economies are in, and why, was fixed in docs/nowcast-extension-protocol.md before any was scored.
 */
import { parseEurostat, type Month, type Quarter } from '../utils/nowcast'
import { ISO2_TO_ISO3 } from './economies'

const ESTAT = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data'
const CACHE_MS = 60 * 60_000
const TIMEOUT_MS = 30_000

const OECD = 'https://sdmx.oecd.org/public/rest/data'

export type NowcastSource = 'Eurostat' | 'OECD'
export interface NowcastEconomy { geo: string; name: string; source: NowcastSource }

/** EU member states by Eurostat geo code (Greece is EL in Eurostat, not GR). */
const EU: { geo: string; name: string }[] = [
  { geo: 'AT', name: 'Austria' }, { geo: 'BE', name: 'Belgium' }, { geo: 'BG', name: 'Bulgaria' }, { geo: 'HR', name: 'Croatia' },
  { geo: 'CY', name: 'Cyprus' }, { geo: 'CZ', name: 'Czechia' }, { geo: 'DK', name: 'Denmark' }, { geo: 'EE', name: 'Estonia' },
  { geo: 'FI', name: 'Finland' }, { geo: 'FR', name: 'France' }, { geo: 'DE', name: 'Germany' }, { geo: 'EL', name: 'Greece' },
  { geo: 'HU', name: 'Hungary' }, { geo: 'IE', name: 'Ireland' }, { geo: 'IT', name: 'Italy' }, { geo: 'LV', name: 'Latvia' },
  { geo: 'LT', name: 'Lithuania' }, { geo: 'LU', name: 'Luxembourg' }, { geo: 'MT', name: 'Malta' }, { geo: 'NL', name: 'Netherlands' },
  { geo: 'PL', name: 'Poland' }, { geo: 'PT', name: 'Portugal' }, { geo: 'RO', name: 'Romania' }, { geo: 'SK', name: 'Slovakia' },
  { geo: 'SI', name: 'Slovenia' }, { geo: 'ES', name: 'Spain' }, { geo: 'SE', name: 'Sweden' },
]

/** Non-EU economies by ISO2 code. */
const NON_EU: { geo: string; name: string }[] = [
  { geo: 'BR', name: 'Brazil' }, { geo: 'CA', name: 'Canada' }, { geo: 'CL', name: 'Chile' }, { geo: 'CO', name: 'Colombia' },
  { geo: 'IN', name: 'India' }, { geo: 'IL', name: 'Israel' }, { geo: 'JP', name: 'Japan' }, { geo: 'MX', name: 'Mexico' },
  { geo: 'NO', name: 'Norway' }, { geo: 'KR', name: 'South Korea' }, { geo: 'TR', name: 'Türkiye' }, { geo: 'GB', name: 'United Kingdom' },
  { geo: 'US', name: 'United States' },
]

export const NOWCAST_ECONOMIES: NowcastEconomy[] = [
  ...EU.map(e => ({ ...e, source: 'Eurostat' as const })), ...NON_EU.map(e => ({ ...e, source: 'OECD' as const })),
].sort((a, b) => a.name.localeCompare(b.name))

/** The nowcast economy for an ISO2 code (Eurostat writes Greece as EL), or null when it is not covered. */
export function nowcastEconomy(iso2: string): NowcastEconomy | null {
  const geo = iso2 === 'GR' ? 'EL' : iso2
  return NOWCAST_ECONOMIES.find(e => e.geo === geo) ?? null
}

export interface NowcastData {
  gdp: Map<Quarter, number>
  ip: Map<Month, number>
  source: NowcastSource
  /** when Eurostat last updated each dataset, as it states it; the OECD's CSV carries no such stamp */
  updated: { gdp: string | null; ip: string | null }
}

async function get(url: string): Promise<{ series: Map<string, number>; updated: string | null }> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!res.ok) throw new Error(`Eurostat HTTP ${res.status}`)
  const json = await res.json() as { updated?: unknown }
  return { series: parseEurostat(json), updated: typeof json?.updated === 'string' ? json.updated : null }
}

/** One OECD series (SDMX CSV) → period → value. Rejects on an unexpected payload. */
export function parseOecdCsv(text: string): Map<string, number> {
  const [head, ...lines] = text.trim().split(/\r?\n/)
  const cols = head.split(','), t = cols.indexOf('TIME_PERIOD'), v = cols.indexOf('OBS_VALUE')
  if (t < 0 || v < 0) throw new Error('Unexpected OECD response shape')
  const rows: [string, number][] = []
  for (const line of lines) {
    const c = line.split(',')
    if (c[v] && Number.isFinite(Number(c[v]))) rows.push([c[t], Number(c[v])])
  }
  // the API returns periods in no particular order
  rows.sort((a, b) => a[0].localeCompare(b[0]))
  const out = new Map(rows)
  if (out.size !== rows.length) throw new Error('OECD returned more than one series')
  return out
}

/** The two OECD queries for one economy, or several joined with "+" (the API allows few requests an hour, so bulk is kinder). */
export const oecdUrls = (iso3: string) => {
  const url = (path: string) => `${OECD}/${path}&dimensionAtObservation=AllDimensions&format=csvfile`
  return {
    gdp: url(`OECD.SDD.NAD,DSD_NAMAIN1@DF_QNA_EXPENDITURE_GROWTH_OECD,1.1/Q.Y.${iso3}.S1.S1.B1GQ._Z._Z._Z.PC.L.G1.T0102?startPeriod=1995-Q1`),
    ip: url(`OECD.SDD.STES,DSD_STES@DF_INDSERV,4.3/${iso3}.M.PRVM.IX.BTE.Y._Z._Z.N?startPeriod=1995-01`),
  }
}

async function getOecd(url: string): Promise<Map<string, number>> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (res.status === 429) throw new Error('OECD hourly request limit reached, try again later')
  if (!res.ok) throw new Error(`OECD HTTP ${res.status}`)
  return parseOecdCsv(await res.text())
}

async function fromOecd(geo: string): Promise<NowcastData> {
  const iso3 = ISO2_TO_ISO3.get(geo)
  if (!iso3) throw new Error(`No ISO3 code for ${geo}`)
  const urls = oecdUrls(iso3)
  const [gdp, ip] = await Promise.all([getOecd(urls.gdp), getOecd(urls.ip)])
  return { gdp, ip, source: 'OECD', updated: { gdp: null, ip: null } }
}

async function fromEurostat(geo: string): Promise<NowcastData> {
  const g = encodeURIComponent(geo)
  const [gdp, ip] = await Promise.all([
    get(`${ESTAT}/namq_10_gdp?format=JSON&lang=EN&geo=${g}&unit=CLV_PCH_PRE&s_adj=SCA&na_item=B1GQ&sinceTimePeriod=1995-Q1`),
    get(`${ESTAT}/sts_inpr_m?format=JSON&lang=EN&geo=${g}&unit=I21&s_adj=SCA&nace_r2=B-D&indic_bt=PRD&sinceTimePeriod=1995-01`),
  ])
  return { gdp: gdp.series as Map<Quarter, number>, ip: ip.series as Map<Month, number>, source: 'Eurostat', updated: { gdp: gdp.updated, ip: ip.updated } }
}

const cache = new Map<string, { at: number; data: NowcastData }>()
const inflight = new Map<string, Promise<NowcastData>>()

/** Both series for one economy. Rejects on a failed request or an unexpected payload. */
export function fetchNowcastData(geo: string): Promise<NowcastData> {
  const hit = cache.get(geo)
  if (hit && Date.now() - hit.at < CACHE_MS) return Promise.resolve(hit.data)
  const running = inflight.get(geo)
  if (running) return running
  const p = (nowcastEconomy(geo)?.source === 'OECD' ? fromOecd(geo) : fromEurostat(geo)).then(data => {
    cache.set(geo, { at: Date.now(), data })
    return data
  }).finally(() => inflight.delete(geo))
  inflight.set(geo, p)
  return p
}
