// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { LineChart } from './LineChart'
import { XYChart } from './XYChart'

vi.mock('./ChartCanvas', async () => {
  const actual = await vi.importActual<typeof import('./ChartCanvas')>('./ChartCanvas')
  const mock = await import('../../test/mockChartCanvas')
  return { ...actual, ChartCanvas: mock.ChartCanvas }
})

const pts = (ys: (number | null)[], x0 = 2000) => ys.flatMap((v, i) => (v === null ? [] : [{ t: x0 + i, v }]))
const chartOptions = (container: HTMLElement) => JSON.parse(container.querySelector('[data-testid="echarts-options"]')?.textContent ?? '{}') as Record<string, any>

describe('LineChart', () => {
  it('breaks a series at missing years instead of bridging the gap', () => {
    const { container } = render(<LineChart ariaLabel="x." xKind="year" fmtY={String} series={[{ key: 'a', label: 'A', color: 'red', points: pts([1, 2, 3, null, null, 4, 5]) }]} />)
    const series = chartOptions(container).series[0]
    expect(series.connectNulls).toBe(false)
    expect(series.data.filter((point: unknown[]) => point[1] === null)).toHaveLength(1)
  })

  it('keeps reference values and the observed-to-forecast boundary in the series options', () => {
    const { container } = render(<LineChart ariaLabel="Forecast." xKind="year" fmtY={String} forecastBoundary={2000.5} refLines={[{ v: 2, label: 'ECB target 2%' }]}
      series={[{ key: 'a', label: 'Observed series', color: 'red', points: pts([1, 2]) }, { key: 'b', label: 'Forecast series', color: 'blue', points: pts([2, 3]), dashed: true }]} />)
    const option = chartOptions(container)
    expect(screen.getByRole('img', { name: /Forecast.*vertical rule separates Observed from Forecast/ })).toBeTruthy()
    expect(option.series[0].name).toBe('Observed series')
    expect(option.series[0].markLine.data).toEqual(expect.arrayContaining([
      expect.objectContaining({ yAxis: 2, name: 'ECB target 2%' }),
      expect.objectContaining({ xAxis: 2000.5, name: 'Observed / Forecast' }),
    ]))
    expect(option.series[1].lineStyle.type).toBe('dashed')
  })

  it('uses the panel word for observed history on the forecast boundary', () => {
    const { container } = render(<LineChart ariaLabel="Forecast." xKind="year" fmtY={String} forecastBoundary={2000.5} observedLabel="Reported"
      series={[{ key: 'a', label: 'Reported', color: 'red', points: pts([1, 2]) }]} />)
    expect(chartOptions(container).series[0].markLine.data[0].name).toBe('Reported / Forecast')
  })

  it('shows interval ranges and observed markers in the ECharts data', () => {
    const { container } = render(<LineChart ariaLabel="Fc." xKind="year" fmtY={v => `${v}%`}
      areas={[{ key: 'ci', label: '95% interval', color: 'red', points: [{ t: 2002, lo: 3, hi: 3 }, { t: 2003, lo: 1, hi: 7 }] }]}
      series={[{ key: 'a', label: 'Actual', color: 'blue', points: pts([1, 2, 3]), markers: true }, { key: 'f', label: 'Forecast', color: 'red', points: [{ t: 2002, v: 3 }, { t: 2003, v: 4 }], dashed: true }]} />)
    const option = chartOptions(container)
    const lower = option.series.find((series: { name: string }) => series.name === 'interval-low-ci')
    const range = option.series.find((series: { name: string }) => series.name === 'interval-range-ci')
    expect(lower.data).toEqual([[2000, null], [2001, null], [2002, 3], [2003, 1]])
    expect(range.data).toEqual([[2000, null], [2001, null], [2002, 0], [2003, 6]])
    // regression: the default strategy does not stack across zero, so a range like −1.3 to +0.1 was drawn above zero
    for (const s of [lower, range]) expect(s.stackStrategy).toBe('all')
    expect(option.series.find((series: { name: string }) => series.name === 'Actual').showSymbol).toBe(true)
    expect(screen.getByTestId('echarts-tooltips').textContent).toContain('95% interval')
    expect(screen.getByTestId('echarts-tooltips').textContent).toContain('1% to 7%')
  })

  it('adds an inside zoom and a visible range control for long histories', () => {
    const series = [{ key: 'a', label: 'A', color: 'red', points: pts(Array.from({ length: 40 }, (_, i) => i)) }]
    const { container } = render(<LineChart ariaLabel="Long series" xKind="year" fmtY={String} series={series} />)
    expect(chartOptions(container).dataZoom).toHaveLength(2)
  })

  it('says so when there is nothing to draw', () => {
    render(<LineChart ariaLabel="x." xKind="year" fmtY={String} series={[{ key: 'a', label: 'A', color: 'red', points: [] }]} />)
    expect(screen.getByText('No data for this period.')).toBeTruthy()
  })
})

describe('XYChart', () => {
  it('plots the observations with a fitted trend and a direct label for the latest year', () => {
    const { container } = render(<XYChart ariaLabel="Okun." xLabel="Growth" yLabel="ΔU" fmtX={String} fmtY={String} fit={{ slope: -0.4, intercept: 0.8 }}
      points={[{ key: '2001', x: 1, y: 0.4, label: '2001' }, { key: '2002', x: 3, y: -0.4, label: '2002' }, { key: '2003', x: 2, y: 0, label: '2003' }]} />)
    const option = chartOptions(container)
    const observations = option.series.find((series: { type: string }) => series.type === 'scatter')
    expect(observations.data).toHaveLength(3)
    expect(observations.data[2].label.formatter).toBe('2003')
    expect(option.series[0].name).toBe('Fitted trend')
    expect(option.xAxis.name).toBe('Growth')
    expect(option.yAxis.name).toBe('ΔU')
  })
})
