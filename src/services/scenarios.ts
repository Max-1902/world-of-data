/** Saved shock scenarios (localStorage `ws-scenarios`), so the Shock Exposure panel can set them side by side. Per device. */
import type { Shock } from '../utils/exposure'

export interface Scenario {
  id: string
  kind: Shock['kind']
  /** partner name for demand / supply, chokepoint id for oil */
  target: string
  /** the assumed fall or price change, %; absent = exposure only */
  size?: number
}

const KEY = 'ws-scenarios'
export const MAX_SCENARIOS = 12

const isScenario = (v: unknown): v is Scenario => {
  const s = v as Scenario | null
  return !!s && typeof s.id === 'string' && (s.kind === 'demand' || s.kind === 'supply' || s.kind === 'oil') && typeof s.target === 'string' && s.target !== ''
    && (s.size === undefined || Number.isFinite(s.size))
}

/** The same shock always has the same id, so saving it twice keeps one. */
export const scenarioId = (s: Omit<Scenario, 'id'>) => `${s.kind}|${s.target}|${s.size ?? ''}`

export function loadScenarios(): Scenario[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter(isScenario).slice(0, MAX_SCENARIOS) : []
  } catch { return [] }
}

/** Stores the list; false when the browser refused, so the panel can say it won't survive a reload. */
export function storeScenarios(list: readonly Scenario[]): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(list)); return true } catch { return false }
}
