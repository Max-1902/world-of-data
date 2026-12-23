import { describe, it, expect, beforeEach } from 'vitest'
import { installLocalStorage } from '../test/helpers'
import { MAX_SCENARIOS, loadScenarios, scenarioId, storeScenarios } from './scenarios'

const s = { kind: 'demand' as const, target: 'China', size: 10 }
describe('saved scenarios', () => {
  beforeEach(() => { installLocalStorage() })
  it('round-trips, with one id per distinct shock', () => {
    expect(storeScenarios([{ id: scenarioId(s), ...s }])).toBe(true)
    expect(loadScenarios()).toEqual([{ id: 'demand|China|10', ...s }])
    expect(scenarioId({ kind: 'demand', target: 'China' })).not.toBe(scenarioId(s))
  })
  it('reads corrupt or foreign data as empty and caps the list', () => {
    localStorage.setItem('ws-scenarios', '{nope'); expect(loadScenarios()).toEqual([])
    localStorage.setItem('ws-scenarios', JSON.stringify([{ id: 'x', kind: 'tariff', target: 'A' }, { id: 'y', kind: 'oil', target: '' }])); expect(loadScenarios()).toEqual([])
    storeScenarios(Array.from({ length: MAX_SCENARIOS + 3 }, (_, i) => ({ id: String(i), kind: 'oil' as const, target: 'h' })))
    expect(loadScenarios()).toHaveLength(MAX_SCENARIOS)
  })
  it('reports a refused write', () => {
    installLocalStorage({ throwOnSet: true })
    expect(storeScenarios([])).toBe(false)
  })
})
