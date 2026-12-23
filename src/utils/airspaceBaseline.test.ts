import { describe, it, expect } from 'vitest'
import { MIN_GLOBAL_FLIGHTS, WINDOW_DAYS, buildBaseline } from './airspaceBaseline'

const NOW = Date.UTC(2026, 11, 23, 12)
const s = (hour: string, n: number, located = MIN_GLOBAL_FLIGHTS) => ({ hour, located, counts: { OIIX: n } })

describe('buildBaseline', () => {
  it('takes the median and the lowest count per FIR and UTC hour', () => {
    const b = buildBaseline([s('2026-12-20T09', 10), s('2026-12-21T09', 30), s('2026-12-22T09', 20), s('2026-12-22T10', 7)], NOW)
    expect(b.firs.OIIX[9]).toEqual([3, 20, 10])
    expect(b.firs.OIIX[10]).toEqual([1, 7, 7])
    expect(b.firs.OIIX[11]).toBeNull()
    expect(b).toMatchObject({ from: '2026-12-20T09', to: '2026-12-22T10', samples: 4 })
  })
  it('ignores partial feeds, samples past the window, repeats of an hour and malformed lines', () => {
    const old = new Date(NOW - (WINDOW_DAYS + 1) * 86_400_000).toISOString().slice(0, 13)
    const b = buildBaseline([s('2026-12-22T09', 20), s('2026-12-22T09', 99), s('2026-12-21T09', 1, MIN_GLOBAL_FLIGHTS - 1), s(old, 1), null, {}, s('2026-12-22T99', 1)], NOW)
    expect(b.samples).toBe(1)
    expect(b.firs.OIIX[9]).toEqual([1, 20, 20])
  })
  it('is empty, not zero, without samples', () => {
    expect(buildBaseline([], NOW)).toMatchObject({ from: null, to: null, samples: 0, firs: {} })
  })
})
