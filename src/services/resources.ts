/**
 * Natural-resource rents (mineral, oil, gas, coal, forest) as a share of GDP, live from World Bank Open Data.
 *
 * Output, capacity and reserves by mineral are in services/minerals.ts. The hand-typed producer ranks, world shares and
 * "strategic" notes that used to be here were removed on 2026-12-30: they had no source per entry and contradicted
 * each other.
 */
import type { WorldBankObservation } from './worldbank'

const WB_BASE = 'https://api.worldbank.org/v2'

const RENT_INDICATORS = {
  'NY.GDP.MINR.RT.ZS': 'Mineral rents (% of GDP)',
  'NY.GDP.PETR.RT.ZS': 'Oil rents (% of GDP)',
  'NY.GDP.NGAS.RT.ZS': 'Natural gas rents (% of GDP)',
  'NY.GDP.COAL.RT.ZS': 'Coal rents (% of GDP)',
  'NY.GDP.FRST.RT.ZS': 'Forest rents (% of GDP)',
  'NY.GDP.TOTL.RT.ZS': 'Total natural resource rents (% of GDP)',
} as const

export interface ResourceRent {
  label: string
  value: number
  year: string
}

const rentCache = new Map<string, ResourceRent[]>()
const RENT_CACHE_TTL = 60 * 60 * 1000

export async function fetchResourceRents(iso2: string): Promise<ResourceRent[]> {
  const key = iso2.toUpperCase()
  const cached = rentCache.get(key)
  if (cached) return cached

  const ids = Object.keys(RENT_INDICATORS) as (keyof typeof RENT_INDICATORS)[]
  const fetches = ids.map(async (id): Promise<ResourceRent | null> => {
    try {
      const url = `${WB_BASE}/country/${key}/indicator/${id}?format=json&date=2015:2024&per_page=10&MRV=1`
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
      if (!res.ok) return null
      const json = await res.json()
      const data = Array.isArray(json) && json.length === 2 ? json[1] : null
      if (!data || !Array.isArray(data)) return null
      const entry = (data as WorldBankObservation[]).find(d => d.value != null)
      if (!entry) return null
      return { label: RENT_INDICATORS[id] as string, value: entry.value as number, year: entry.date as string }
    } catch {
      return null
    }
  })

  const results = (await Promise.all(fetches)).filter((r): r is ResourceRent => r != null)
  rentCache.set(key, results)
  setTimeout(() => rentCache.delete(key), RENT_CACHE_TTL)
  return results
}

/** What the analyst can ask for, for its context block (kept short). */
export function resourceCapabilitySummary(): string {
  return 'Minerals and mining, any country (data tool "resources"): annual output by mineral in tonnes (British Geological Survey), reserves, capacity and export controls (USGS Mineral Commodity Summaries 2026), and World Bank resource rents (% of GDP).'
}
