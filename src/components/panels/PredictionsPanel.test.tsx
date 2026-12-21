// @vitest-environment jsdom
import { beforeEach, describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import type { Pt } from '../../utils/econAnalysis'

vi.mock('../charts/ChartCanvas', async () => {
  const actual = await vi.importActual<typeof import('../charts/ChartCanvas')>('../charts/ChartCanvas')
  const mock = await import('../../test/mockChartCanvas')
  return { ...actual, ChartCanvas: mock.ChartCanvas }
})

/** Seeded PRNG (mulberry32), centred: deterministic noise that is not itself an AR process (a sine wave would be). */
function rng(seed: number) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 - 0.5 }
}
const r = rng(7)
const noise = (_i: number) => 1.6 * r()
const pts = (ys: number[], x0: number): Pt[] => ys.map((y, i) => ({ x: x0 + i, y }))
// stationary around 2 with persistence: AR(2) fits a settling model
const gdp: number[] = [2, 2.5]
for (let i = 2; i < 40; i++) gdp.push(0.8 + 0.5 * gdp[i - 1] + 0.1 * gdp[i - 2] + noise(i))
// explosive: y_t = 1.2 y_{t-1} + noise, so the AR(2) fit is non-stationary
const unemp: number[] = [1, 1.3]
for (let i = 2; i < 25; i++) unemp.push(1.2 * unemp[i - 1] + noise(i))

// 1980s hyperinflation, then decades of low single digits: the shape that made AR(2) forecast Peru at 215%
const hyper: number[] = [60, 75, 110, 160, 1700, 7500, 400, 50, 20, 12, 8]
for (let i = 0; i < 30; i++) hyper.push(2.5 + noise(i))

const base = {
  'NY.GDP.MKTP.KD.ZG': { points: pts(gdp, 1986) },
  'FP.CPI.TOTL.ZG': { points: pts([1, 2, 3], 2023) },
  'SL.UEM.TOTL.ZS': { points: pts(unemp, 2001) },
}
const data = { iso2: 'DE', name: 'Germany', series: { ...base } as Record<string, { points: Pt[] }> }
vi.mock('../../hooks/useCountryLookup', () => ({
  useCountryLookup: () => ({ iso2: 'DE', setIso2: () => {}, countries: [], listError: null, data, status: 'ready', error: null, europe: null, europeStatus: 'idle', retry: () => {} }),
}))

const { PredictionsPanel, significance } = await import('./PredictionsPanel')

function markedPointCount(card: HTMLElement) {
  const options = JSON.parse(card.querySelector('[data-testid="echarts-options"]')?.textContent ?? '{}')
  return (options.series ?? []).filter((series: { type?: string; showSymbol?: boolean }) => series.type === 'line' && series.showSymbol)
    .reduce((total: number, series: { data?: unknown[] }) => total + (series.data?.length ?? 0), 0)
}

describe('PredictionsPanel', () => {
  beforeEach(() => { data.series = { ...base } })

  it('states the forecast direction with start and end values, and whether "no change" is inside the interval', () => {
    render(<PredictionsPanel />)
    const gdpCard = screen.getByRole('region', { name: 'Real GDP growth' })
    expect(gdpCard.textContent).toMatch(/Forecast direction\s*(Rising|Falling|Flat)/)
    expect(gdpCard.textContent).toMatch(/\(2025\) → .*\(2028\)/)
    expect(gdpCard.textContent).toMatch(/95% interval .* (includes|excludes) the 2025 value/)
    expect(gdpCard.textContent).toContain('Recent trend')
  })

  it('puts a marker on every shown actual year and every forecast step, and the period switch changes how many years are shown', () => {
    render(<PredictionsPanel />)
    const card = screen.getByRole('region', { name: 'Real GDP growth' })
    // default "Since 2000": 26 actual years (2000–2025) + forecast anchor + 3 forecast years
    expect(markedPointCount(card)).toBe(26 + 4)
    fireEvent.click(screen.getByRole('button', { name: 'All years' }))
    expect(markedPointCount(card)).toBe(40 + 4)
  })

  it('lists every actual year and every forecast year in the table view', () => {
    render(<PredictionsPanel />)
    const card = screen.getByRole('region', { name: 'Real GDP growth' })
    fireEvent.click(card.querySelector('.viz-toggle button:nth-child(2)')!)
    expect(card.querySelectorAll('tbody tr')).toHaveLength(40 + 3)
  })

  it('warns when the headline AR(2) fit is non-stationary, and does not claim a long-run level', () => {
    data.series['NY.GDP.MKTP.KD.ZG'] = { points: pts(unemp, 2001) }
    render(<PredictionsPanel />)
    const card = screen.getByRole('region', { name: 'Real GDP growth' })
    expect(card.textContent).toContain('Unstable fit.')
    expect(card.textContent).not.toContain('converges toward')
  })

  it('GDP keeps AR(2) with a naive comparison line and an interval from its own past errors', () => {
    render(<PredictionsPanel />)
    const card = screen.getByRole('region', { name: 'Real GDP growth' })
    expect(card.textContent).toContain('AR(2) forecast')
    expect(card.textContent).toContain('Naive baseline')
    expect(card.textContent).toMatch(/Interval set from AR\(2\)'s own last 20 out-of-sample errors/)
    expect(card.textContent).toContain('Backtested on 192 World Bank economies')
  })

  it('GDP with 30 years: the 3-year interval falls back to the textbook one and does not claim the measured coverage', () => {
    // 30 years give 20 / 19 / 18 past errors at 1 / 2 / 3 years ahead; 19 are needed
    data.series['NY.GDP.MKTP.KD.ZG'] = { points: pts(gdp.slice(10), 1996) }
    render(<PredictionsPanel />)
    const card = screen.getByRole('region', { name: 'Real GDP growth' })
    expect(card.textContent).toContain('3-year: too few past errors, textbook interval shown instead')
    expect(card.textContent).toContain('95% interval (held 93.1% of outcomes in backtests since 2010)')
    expect(card.textContent).toMatch(/The 2028 95% interval \(coverage not measured for this series\)/)
  })

  it('unemployment headlines "no change", with no AR(2) forecast or instability warning even when AR(2) would explode', () => {
    render(<PredictionsPanel />)
    const card = screen.getByRole('region', { name: 'Unemployment' })
    expect(card.textContent).toContain('No-change forecast')
    expect(card.textContent).toContain('flat by construction')
    expect(card.textContent).not.toContain('AR(2) forecast')
    expect(card.textContent).not.toContain('Unstable fit.')
    expect(card.textContent).toMatch(/unscaled it held only 89%/)
    expect(card.textContent).toContain('95% interval (held 94.7% of outcomes in backtests since 2010)')
  })

  it('inflation after a hyperinflation: forecasts "no change", and states the huge interval instead of drawing it', () => {
    data.series['FP.CPI.TOTL.ZG'] = { points: pts(hyper, 1985) }
    render(<PredictionsPanel />)
    const card = screen.getByRole('region', { name: 'Inflation (CPI)' })
    const last = hyper[hyper.length - 1]
    expect(card.textContent).toContain(`${last.toFixed(1)}% (2025) → ${last.toFixed(1)}% (2028): flat by construction`)
    expect(card.textContent).toContain('too wide to draw against this history')
    expect(card.textContent).not.toContain('AR(2) forecast')
  })

  it('declines to forecast a series that is too short, but still draws the years it has', () => {
    render(<PredictionsPanel />)
    const card = screen.getByRole('region', { name: 'Inflation (CPI)' })
    expect(card.textContent).toContain('Observed data only, 2023–2025: no forecast, because only 3 years of data (15 are needed)')
    expect(card.textContent).toContain('nothing is filled in or estimated')
    expect(markedPointCount(card)).toBeGreaterThanOrEqual(3)
    expect(card.textContent).not.toContain('Forecast direction')
  })

  it('says so when a country reports no data for the series at all', () => {
    data.series['FP.CPI.TOTL.ZG'] = { points: [] }
    render(<PredictionsPanel />)
    expect(screen.getByText(/Inflation \(CPI\): no data reported for this country/)).toBeTruthy()
  })
})

describe('significance sentence', () => {
  it('never lets "lower MAE" stand alone: it says whether the gap could be chance', () => {
    expect(significance({ stat: -0.6, p: 0.56, n: 51 })).toMatch(/not statistically significant .* p = 0\.56, 51 folds/)
    expect(significance({ stat: -4, p: 0.0002, n: 51 })).toMatch(/is statistically significant .* p < 0\.001/)
    expect(significance(null)).toMatch(/Too few folds/)
  })
})
