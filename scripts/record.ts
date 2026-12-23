/**
 * The local recorder: keeps what can't be recovered later. Run hourly by a LaunchAgent (scripts/install-mac-recorder.sh)
 * or by hand; safe to run any number of times.
 *
 *  1. airspace: one OpenSky aircraft count per FIR box and UTC hour, appended to <state>/airspace-samples.jsonl
 *  2. forecasts: once a day, the headline forecasts for the G20 economies (growth, inflation, unemployment) with the
 *     IMF's figures, appended to <repo>/public/data/forecast-ledger.json only when their inputs changed
 *  3. baseline: at most once a week, <repo>/src/data/airspace-baseline.json rebuilt from the samples
 *
 * Each part fails on its own, writes nothing partial, and is retried on the next run. Missed hours and days stay missing:
 * nothing is backfilled. OpenSky keys come from the environment (OPENSKY_USER, OPENSKY_PASS) and are never logged.
 *
 * Usage: record <repo dir to write into> <state dir>
 */
import fs from 'node:fs'
import path from 'node:path'
import { parseWeo } from '../api/imf-weo'
import { fetchSeriesForCountries } from '../src/services/countryLookup'
import { ISO3_TO_ISO2 } from '../src/services/economies'
import { WEO_FOR_WB, weoPoints, type WeoPayload } from '../src/services/imfWeo'
import { FIR_REGIONS } from '../src/services/notam'
import { parseStates } from '../src/services/opensky'
import { MIN_GLOBAL_FLIGHTS, buildBaseline, countByFir, type AirspaceBaseline, type AirspaceSample } from '../src/utils/airspaceBaseline'
import { FORECAST_HORIZON, MIN_HISTORY, POLICY, headlineForecast } from '../src/utils/forecastPolicy'
import { appendToLedger, makeRecord, type ForecastLedger, type ForecastRecord } from '../src/utils/forecastRecord'
import { G20_ISO3 } from '../src/utils/homeForecast'

const [REPO, STATE] = process.argv.slice(2)
if (!REPO || !STATE) throw new Error('usage: record <repo dir> <state dir>')
const LEDGER = path.join(REPO, 'public/data/forecast-ledger.json')
const BASELINE = path.join(REPO, 'src/data/airspace-baseline.json')
const SAMPLES = path.join(STATE, 'airspace-samples.jsonl')
const FORECAST_DAY = path.join(STATE, 'forecasts-checked')
const WEEK_MS = 7 * 86_400_000

const now = new Date()
const today = now.toISOString().slice(0, 10)
const read = (f: string) => { try { return fs.readFileSync(f, 'utf8') } catch { return '' } }
/** Replace a file in one step, so a crash can't leave half of it. */
const write = (f: string, text: string) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(`${f}.tmp`, text); fs.renameSync(`${f}.tmp`, f) }
const samples = () => read(SAMPLES).split('\n').flatMap(l => { try { return l ? [JSON.parse(l) as AirspaceSample] : [] } catch { return [] } })

async function getJson(url: string, init: RequestInit = {}): Promise<unknown> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) })
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`)
  return res.json()
}

async function recordAirspace(): Promise<string> {
  const hour = now.toISOString().slice(0, 13)
  if (samples().some(s => s.hour === hour)) return `${hour} already recorded`
  const { OPENSKY_USER: id, OPENSKY_PASS: secret } = process.env
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (id && secret) {
    const t = await getJson('https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token', {
      method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }),
    }) as { access_token?: string }
    if (t.access_token) headers.Authorization = `Bearer ${t.access_token}`
  }
  const flights = parseStates(await getJson('https://opensky-network.org/api/states/all', { headers }) as { states?: unknown[][] })
  if (flights.length < MIN_GLOBAL_FLIGHTS) throw new Error(`partial feed (${flights.length} aircraft), not recorded`)
  const sample: AirspaceSample = { hour, located: flights.length, counts: countByFir(flights, FIR_REGIONS) }
  fs.mkdirSync(STATE, { recursive: true })
  fs.appendFileSync(SAMPLES, `${JSON.stringify(sample)}\n`)
  return `${hour}: ${flights.length} aircraft`
}

async function recordForecasts(): Promise<string> {
  if (read(FORECAST_DAY).trim() === today) return 'already checked today'
  const iso2 = G20_ISO3.map(c => ISO3_TO_ISO2.get(c)!)
  const meta = await getJson('https://www.imf.org/external/datamapper/api/v1/indicators')
  const fresh: ForecastRecord[] = []
  for (const id of Object.keys(POLICY)) {
    const ind = WEO_FOR_WB[id]
    const [wb, raw] = await Promise.all([fetchSeriesForCountries(iso2, id, undefined, 60_000), getJson(`https://www.imf.org/external/datamapper/api/v1/${ind}`)])
    const weo = parseWeo(ind, raw, meta) as WeoPayload
    G20_ISO3.forEach((iso3, i) => {
      const series = wb[iso2[i]].points
      const hf = headlineForecast(id, series, FORECAST_HORIZON)
      if (series.length < MIN_HISTORY || !hf) return
      const points = hf.forecast.points
      fresh.push(makeRecord({ key: `${iso2[i]}|${id}`, issued: today, model: hf.headline, series, points, imf: { vintage: weo.vintage, points: weoPoints(weo, iso3, points.map(p => p.year)) } }))
    })
  }
  if (!fresh.length) throw new Error('no forecast could be made, nothing recorded')
  const text = read(LEDGER)
  // an unreadable ledger must stop the run, never be replaced by an empty one
  const ledger: ForecastLedger = text ? JSON.parse(text) : { started: today, records: [] }
  const { ledger: next, added } = appendToLedger(ledger, fresh)
  if (added) write(LEDGER, `{\n"started": ${JSON.stringify(next.started)},\n"records": [\n${next.records.map(r => JSON.stringify(r)).join(',\n')}\n]\n}\n`)
  write(FORECAST_DAY, today)
  return `${fresh.length} forecasts checked, ${added} new`
}

function publishBaseline(): string {
  const current = JSON.parse(read(BASELINE)) as AirspaceBaseline
  // the hour stamp lacks minutes; ":00Z" makes it a full ISO time
  if (current.to && now.getTime() - Date.parse(`${current.to}:00Z`) < WEEK_MS) return 'published less than a week ago'
  const next = buildBaseline(samples(), now.getTime())
  if (!next.samples || next.to === current.to) return 'no new samples'
  write(BASELINE, `${JSON.stringify(next)}\n`)
  return `rebuilt from ${next.samples} samples`
}

let failed = false
for (const [name, run] of [['airspace', recordAirspace], ['forecasts', recordForecasts], ['baseline', async () => publishBaseline()]] as const) {
  try { console.log(`${name}: ${await run()}`) } catch (e) { failed = true; console.error(`${name}: failed, ${e instanceof Error ? e.message : String(e)}`) }
}
process.exitCode = failed ? 1 : 0
