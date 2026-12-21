// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { ChartFrame } from './ChartFrame'
import { BarsChart } from './BarsChart'
import { RankChart } from './RankChart'
import { CorrMatrixChart } from './CorrMatrixChart'
import { TimeSeriesChart } from './TimeSeriesChart'
import { HeatmapChart } from './HeatmapChart'
import { MagnitudeChart } from './MagnitudeChart'
import type { CorrMatrix } from '../../utils/countryStats'

vi.mock('./ChartCanvas', async () => {
  const actual = await vi.importActual<typeof import('./ChartCanvas')>('./ChartCanvas')
  const mock = await import('../../test/mockChartCanvas')
  return { ...actual, ChartCanvas: mock.ChartCanvas }
})

function chartOptions(container?: HTMLElement) {
  const root = container ?? document.body
  return JSON.parse(within(root).getByTestId('echarts-options').textContent ?? '{}') as Record<string, any>
}

describe('ChartFrame', () => {
  const table = { columns: ['Region', 'Count'], rows: [['Alpha', 3], ['Beta', 5]] }

  it('shows the chart first and swaps in a table carrying every value', () => {
    render(<ChartFrame title="Quakes by region" subtitle="last 7 days" table={table}><div data-testid="plot" /></ChartFrame>)
    expect(screen.getByRole('heading', { name: 'Quakes by region' })).toBeTruthy()
    expect(screen.getByText('last 7 days')).toBeTruthy()
    expect(screen.getByTestId('plot')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Chart' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Table' }))
    expect(screen.queryByTestId('plot')).toBeNull()
    const grid = screen.getByRole('table')
    expect(within(grid).getAllByRole('columnheader').map(h => h.textContent)).toEqual(['Region', 'Count'])
    expect(within(grid).getByRole('rowheader', { name: 'Beta' })).toBeTruthy()
    expect(within(grid).getByText('5')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Chart' }))
    expect(screen.getByTestId('plot')).toBeTruthy()
  })

  it('renders an optional footer', () => {
    render(<ChartFrame title="T" table={table} footer={<span>Source: USGS</span>}><i /></ChartFrame>)
    expect(screen.getByText('Source: USGS')).toBeTruthy()
  })
})

describe('BarsChart', () => {
  const items = [{ label: 'Mon', value: 4 }, { label: 'Tue', value: 0 }, { label: 'Wed', value: 12, detail: 'peak day' }]

  it('passes all values and category labels to the accessible ECharts canvas', () => {
    render(<BarsChart items={items} ariaLabel="Fires per day" unit="fires" />)
    expect(screen.getByRole('img', { name: /Fires per day/ })).toBeTruthy()
    const option = chartOptions()
    expect(option.series[0].data).toEqual([4, 0, 12])
    expect(option.xAxis.data).toEqual(['Mon', 'Tue', 'Wed'])
    expect(option.series[0].label.show).toBe(true)
    expect(screen.getByTestId('echarts-tooltips').textContent).toContain('peak day')
  })

  it('thins dense x-axis labels by the requested interval', () => {
    const many = Array.from({ length: 24 }, (_, i) => ({ label: `${i}h`, value: i + 1 }))
    const { container } = render(<BarsChart items={many} ariaLabel="By hour" unit="x" tickEvery={6} />)
    const labels = within(container).getByTestId('echarts-axis-labels').textContent ?? ''
    expect(labels).toContain('0h')
    expect(labels).toContain('6h')
    expect(labels).toContain('18h')
    expect(labels).not.toContain('5h')
  })

  it('renders an empty data series without throwing', () => {
    expect(() => render(<BarsChart items={[]} ariaLabel="empty" unit="x" />)).not.toThrow()
    expect(screen.getByRole('img', { name: /empty/ })).toBeTruthy()
  })
})

describe('RankChart', () => {
  const items = [
    { key: 'a', label: 'Japan', value: 10, text: '10.0' },
    { key: 'b', label: 'A very long country name indeed', value: 5, text: '5.0', detail: 'est. 2022' },
  ]

  it('keeps ranked labels and direct values, and selects a clicked country', () => {
    const onSelect = vi.fn()
    render(<RankChart items={items} ariaLabel="Top countries" onSelect={onSelect} />)
    expect(screen.getByRole('img', { name: 'Top countries' })).toBeTruthy()
    const option = chartOptions()
    expect(option.yAxis.data).toEqual(items.map(item => item.label))
    expect(option.series[0].data).toEqual([10, 5])
    fireEvent.click(screen.getByTestId('chart-point-0-0'))
    expect(onSelect).toHaveBeenCalledWith('a')
    expect(screen.getByTestId('echarts-axis-labels').textContent).toContain('A very long')
    expect(screen.getByTestId('echarts-tooltips').textContent).toContain('est. 2022')
  })
})

describe('RankChart sizeWith', () => {
  const above = [{ key: 'a', label: 'Japan', value: 3, text: '+3.0 σ' }]
  const below = [{ key: 'b', label: 'Central African Republic', value: 1.5, text: '−1.5 σ' }]

  it('uses a shared category width and quantitative scale for stacked comparison charts', () => {
    const a = render(<RankChart items={above} sizeWith={[...above, ...below]} ariaLabel="above" />).container
    const b = render(<RankChart items={below} sizeWith={[...above, ...below]} ariaLabel="below" />).container
    const optionA = chartOptions(a), optionB = chartOptions(b)
    expect(optionA.grid.left).toBe(optionB.grid.left)
    expect(optionA.xAxis.max).toBe(optionB.xAxis.max)
    expect(optionB.series[0].data[0] / optionA.series[0].data[0]).toBe(0.5)
  })
})

describe('CorrMatrixChart', () => {
  const matrix: CorrMatrix = {
    ids: ['gdp', 'life'],
    rho: [[1, 0.82], [0.82, 1]],
    n: [[150, 140], [140, 150]],
  } as unknown as CorrMatrix

  it('keeps each correlation coefficient and lets a valid cell open its pair', () => {
    const onPick = vi.fn()
    render(<CorrMatrixChart matrix={matrix} labels={['GDP', 'Life']} names={['GDP', 'Life expectancy']} onPick={onPick} />)
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('2 country indicators')
    const cells = chartOptions().series[0].data
    expect(cells).toHaveLength(4)
    expect(cells[1].labelText).toBe('.82')
    fireEvent.click(screen.getByTestId('chart-point-0-0')) // diagonal is not selectable
    expect(onPick).not.toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('chart-point-0-1'))
    expect(onPick).toHaveBeenCalledWith(0, 1)
  })
})

describe('TimeSeriesChart', () => {
  const t0 = Date.UTC(2026, 9, 1)
  const points = Array.from({ length: 6 }, (_, i) => ({ t: t0 + i * 3_600_000, value: i * 2, avg: i >= 2 ? i : null }))
  const props = {
    points, valueLabel: 'Detections', avgLabel: '3h avg', ariaLabel: 'Detections per hour.',
    fmtTick: (t: number) => `${new Date(t).getUTCHours()}h`, fmtTitle: (t: number) => `at ${new Date(t).getUTCHours()}:00`,
  }

  it('renders both series, the legend, and width-aware first/middle/last ticks', () => {
    const { container } = render(<TimeSeriesChart {...props} />)
    expect(screen.getByRole('img', { name: /Detections per hour\./ })).toBeTruthy()
    expect(container.querySelector('.viz-legend')?.textContent).toContain('3h avg')
    const option = chartOptions(container)
    expect(option.series[0].data).toEqual([0, 2, 4, 6, 8, 10])
    expect(option.series[1].data).toEqual([null, null, 2, 3, 4, 5])
    const labels = within(container).getByTestId('echarts-axis-labels').textContent ?? ''
    expect(labels).toContain('0h')
    expect(labels).toContain('2h')
    expect(labels).toContain('5h')
  })

  it('formats the exact bucket value and trailing average for ECharts tooltips', () => {
    render(<TimeSeriesChart {...props} />)
    const tooltip = screen.getByTestId('echarts-tooltips').textContent ?? ''
    expect(tooltip).toContain('at 2:00')
    expect(tooltip).toContain('4')
    expect(tooltip).toContain('2.0')
  })
})

describe('HeatmapChart', () => {
  it('renders the cell matrix and keeps row selection on chart clicks', () => {
    const onRowClick = vi.fn()
    const matrix = { rows: ['Asia', 'Europe'], cols: [1, 2, 3], cells: [[1, 0, 2], [0, 4, 1]], max: 4 }
    render(<HeatmapChart matrix={matrix as never} unit="quakes" fmtCol={t => `d${t}`} ariaLabel="Region by day" onRowClick={onRowClick} />)
    expect(screen.getByRole('img', { name: /Region by day/ })).toBeTruthy()
    expect(chartOptions().series[0].data).toHaveLength(6)
    fireEvent.click(screen.getByTestId('chart-point-0-0'))
    expect(onRowClick).toHaveBeenCalledWith('Asia')
  })
})

describe('MagnitudeChart', () => {
  it('explains itself instead of drawing a curve through fewer than two points', () => {
    render(<MagnitudeChart gr={{ points: [] } as never} />)
    expect(screen.getByText(/Too few earthquakes/)).toBeTruthy()
  })
})
