import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import type { GutenbergRichter } from '../../utils/dataAnalytics'
import { ChartCanvas, chartBase, chartTooltip, useChartPalette } from './ChartCanvas'

/** Gutenberg–Richter cumulative earthquake counts, with a true logarithmic count axis and fitted slope. */
export function MagnitudeChart({ gr }: { gr: GutenbergRichter }) {
  const palette = useChartPalette()
  const points = gr.points
  const minMagnitude = points[0]?.m ?? 0
  const maxMagnitude = points[points.length - 1]?.m ?? 1
  const count = gr.n || 1
  const decades = Math.max(1, Math.ceil(Math.log10(count)))
  const xStep = (maxMagnitude - minMagnitude) / 0.5 * 34 > 450 ? 1 : 0.5
  const option = useMemo<EChartsOption>(() => ({
    ...chartBase(palette),
    grid: { left: 48, right: 18, top: 12, bottom: 30 },
    xAxis: {
      type: 'value', min: minMagnitude, max: maxMagnitude, interval: xStep,
      axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: palette.faint, fontSize: 10, formatter: (value: number) => value.toFixed(1) },
      splitLine: { show: false }, axisPointer: { show: true, label: { show: false } },
    },
    yAxis: {
      type: 'log', logBase: 10, min: 1, max: 10 ** decades,
      axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: palette.faint, fontSize: 10, formatter: (value: number) => value.toLocaleString() },
      splitLine: { show: true, lineStyle: { color: palette.grid, width: 1 } }, axisPointer: { show: true, label: { show: false } },
    },
    axisPointer: { type: 'cross', lineStyle: { color: palette.faint, type: 'dashed' }, label: { backgroundColor: palette.surface2 } },
    tooltip: {
      ...chartBase(palette).tooltip, trigger: 'item',
      formatter: (raw: unknown) => {
        const entry = raw as { data?: { magnitude?: number; cumulative?: number } } | undefined
        const point = entry?.data
        return point ? chartTooltip(`Magnitude ≥ ${(point.magnitude ?? 0).toFixed(1)}`, [{ value: (point.cumulative ?? 0).toLocaleString(), label: 'earthquakes', color: palette.series[0] }]) : ''
      },
    },
    series: [
      ...(gr.b == null ? [] : [{ type: 'line', name: 'Fit, slope −b', data: [minMagnitude, maxMagnitude].map(magnitude => [magnitude, count * 10 ** (-gr.b! * (magnitude - gr.mc))]), showSymbol: false, lineStyle: { color: palette.series[1], width: 1.6, type: 'dashed' }, tooltip: { show: false }, z: 1 }]),
      { type: 'scatter', name: 'Observed (cumulative)', data: points.map(point => ({ value: [point.m, point.cumulative], magnitude: point.m, cumulative: point.cumulative, symbolSize: 8, itemStyle: { color: palette.series[0], borderColor: palette.surface, borderWidth: 1.5 } })), emphasis: { focus: 'self', scale: 1.4 }, z: 2 },
    ],
  } as EChartsOption), [decades, gr.b, gr.mc, gr.n, maxMagnitude, minMagnitude, palette, points, xStep])

  if (points.length < 1) return <div className="viz-note">Too few earthquakes to plot a magnitude–frequency curve.</div>
  return <>
    <div className="viz-legend">
      <span><i className="sw bar" style={{ background: 'var(--series-1)', borderRadius: '50%' }} />Observed (cumulative)</span>
      {gr.b != null && <span><i className="sw line dashed" style={{ background: 'var(--series-2)' }} />Fit, slope −b</span>}
    </div>
    <ChartCanvas option={option} height={190} ariaLabel={`Cumulative earthquake count by minimum magnitude on a log scale, ${gr.n} quakes from magnitude ${gr.mc}.`} />
  </>
}
