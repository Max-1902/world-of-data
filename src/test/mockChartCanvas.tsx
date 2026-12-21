import type { EChartsOption } from 'echarts'

interface ChartClickEvent {
  componentType?: string
  seriesType?: string
  seriesIndex?: number
  dataIndex?: number
  data?: unknown
  value?: unknown
  name?: string
}

interface Props {
  option: EChartsOption
  height: number
  ariaLabel: string
  onClick?: (event: ChartClickEvent) => void
  className?: string
}

type TestSeries = { type?: string; name?: string; data?: unknown[] }
type TestAxis = { type?: string; data?: unknown[]; axisLabel?: { formatter?: unknown } }

/** Test-only ECharts boundary: expose the real chart option without requiring a Canvas/WebGL implementation in jsdom. */
export function ChartCanvas({ option, height, ariaLabel, onClick, className = '' }: Props) {
  const series = ((option as { series?: TestSeries[] }).series ?? [])
  const axes = [
    ...((Array.isArray(option.xAxis) ? option.xAxis : option.xAxis ? [option.xAxis] : []) as TestAxis[]),
    ...((Array.isArray(option.yAxis) ? option.yAxis : option.yAxis ? [option.yAxis] : []) as TestAxis[]),
  ]
  const categoryAxis = axes.find(axis => axis.type === 'category' && axis.data)
  const axisLabels = axes.flatMap(axis => (axis.data ?? []).map((value, index) => {
    const formatter = axis.axisLabel?.formatter
    return typeof formatter === 'function' ? String((formatter as (value: unknown, index: number) => unknown)(value, index)) : String(value)
  }))
  const optionText = JSON.stringify(option, (_key, value) => typeof value === 'function' ? '[function]' : value)
  const tooltip = option.tooltip as { trigger?: string; formatter?: (value: unknown) => unknown } | undefined
  const tooltipSamples = typeof tooltip?.formatter === 'function'
    ? series.flatMap((current, seriesIndex) => (current.data ?? []).map((value, dataIndex) => {
        const label = pointLabel(value, dataIndex, categoryAxis?.data, current.name)
        const sample = { componentType: 'series', seriesType: current.type, seriesIndex, dataIndex, data: value, value, name: label }
        try {
          return String(tooltip.trigger === 'axis' ? tooltip.formatter!([sample]) : tooltip.formatter!(sample))
        } catch {
          return ''
        }
      }))
    : []

  return <div className={`chart-canvas ${className}`} style={{ width: '100%', height }} role="img" aria-label={ariaLabel} data-testid="chart-canvas">
    <pre hidden data-testid="echarts-options">{optionText}</pre>
    <pre hidden data-testid="echarts-tooltips">{tooltipSamples.join('\n')}</pre>
    <pre hidden data-testid="echarts-axis-labels">{axisLabels.join('\n')}</pre>
    {series.flatMap((current, seriesIndex) => (current.data ?? []).map((value, dataIndex) => {
      const label = pointLabel(value, dataIndex, categoryAxis?.data, current.name)
      return <button
        key={`${seriesIndex}-${dataIndex}`}
        type="button"
        data-testid={`chart-point-${seriesIndex}-${dataIndex}`}
        onClick={() => onClick?.({ componentType: 'series', seriesType: current.type, seriesIndex, dataIndex, data: value, value, name: label })}
      >{label}</button>
    }))}
  </div>
}

function pointLabel(value: unknown, index: number, categories?: unknown[], seriesName?: string): string {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const point = value as Record<string, unknown>
    if (typeof point.name === 'string') return point.name
    if (typeof point.label === 'string') return point.label
    if (typeof point.row === 'string') return point.row
    if (typeof point.i === 'number' && typeof point.j === 'number') return `${point.i} × ${point.j}`
  }
  const category = categories?.[index]
  if (typeof category === 'string') return category
  return String(seriesName ?? `Point ${index + 1}`)
}
