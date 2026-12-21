import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import { useElementWidth } from './useElementWidth'
import { ChartCanvas, chartBase, chartTooltip, useChartPalette } from './ChartCanvas'

export interface TimePoint {
  t: number
  value: number
  /** Smoothed series; null until it has a full window. */
  avg: number | null
  /** Extra tooltip lines. */
  lines?: string[]
}

const DAY = 86_400_000

/** Keep sub-daily axes on UTC midnights and thin labels by the actual width. */
function visibleTicks(points: TimePoint[], width: number, fmt: (t: number) => string): Set<number> {
  const n = points.length
  if (!n) return new Set()
  const step = n > 1 ? points[1].t - points[0].t : DAY
  if (step < DAY && points[n - 1].t - points[0].t >= 2 * DAY) {
    const band = Math.max(1, (width - 48) / n)
    const approxLabelWidth = Math.max(42, fmt(points[0].t).length * 6 + 16)
    const every = Math.max(1, Math.ceil(approxLabelWidth / (band * (DAY / step))))
    const mids = points.map((point, index) => point.t % DAY === 0 ? index : -1).filter(index => index >= 0)
    return new Set(mids.filter((index, ordinal) => ordinal % every === 0))
  }
  return new Set([0, Math.floor((n - 1) / 2), n - 1])
}

/** Columns per time bucket with an optional trailing mean, drawn on a shared axis. */
export function TimeSeriesChart({ points, valueLabel, avgLabel, fmtTick, fmtTitle, ariaLabel }: {
  points: TimePoint[]
  valueLabel: string
  avgLabel?: string
  fmtTick: (t: number) => string
  fmtTitle: (t: number) => string
  ariaLabel: string
}) {
  const [measure, width] = useElementWidth<HTMLDivElement>()
  const palette = useChartPalette()
  const ticks = visibleTicks(points, width, fmtTick)
  const option = useMemo<EChartsOption>(() => ({
    ...chartBase(palette),
    grid: { left: 44, right: 12, top: 12, bottom: 28 },
    xAxis: {
      type: 'category', data: points.map((_, index) => index),
      axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: false },
      axisLabel: { color: palette.faint, fontSize: 10, interval: 0, formatter: (_: string, index: number) => ticks.has(index) ? fmtTick(points[index].t) : '' },
      axisPointer: { show: true, label: { show: false } },
    },
    yAxis: {
      type: 'value', min: 0, minInterval: 1,
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: palette.faint, fontSize: 10 },
      splitLine: { show: true, lineStyle: { color: palette.grid, width: 1 } },
    },
    tooltip: {
      ...chartBase(palette).tooltip, trigger: 'axis', axisPointer: { type: 'shadow' },
      formatter: (raw: unknown) => {
        const entry = (Array.isArray(raw) ? raw[0] : raw) as { dataIndex?: number } | undefined
        const point = points[entry?.dataIndex ?? -1]
        if (!point) return ''
        const rows = [{ label: valueLabel, value: point.value.toLocaleString(), color: palette.series[0] }]
        if (avgLabel && point.avg !== null) rows.push({ label: avgLabel, value: point.avg.toFixed(1), color: palette.series[1] })
        for (const line of point.lines ?? []) rows.push({ label: '', value: line, color: '' })
        return chartTooltip(fmtTitle(point.t), rows)
      },
    },
    series: [
      { type: 'bar', name: valueLabel, data: points.map(point => point.value), barMaxWidth: 24, itemStyle: { color: palette.series[0], borderRadius: [3, 3, 0, 0] }, emphasis: { itemStyle: { color: palette.accent } } },
      ...(avgLabel ? [{ type: 'line', name: avgLabel, data: points.map(point => point.avg), connectNulls: false, showSymbol: false, lineStyle: { color: palette.series[1], width: 2 }, emphasis: { focus: 'series' } }] : []),
    ],
  } as EChartsOption), [avgLabel, fmtTick, fmtTitle, palette, points, ticks, valueLabel])

  return <div ref={measure} className="chart-measure">
    {avgLabel && <div className="viz-legend"><span><i className="sw bar" style={{ background: 'var(--series-1)' }} />{valueLabel}</span><span><i className="sw line" style={{ background: 'var(--series-2)' }} />{avgLabel}</span></div>}
    <ChartCanvas option={option} height={150} ariaLabel={`${ariaLabel} Use the table view for exact values.`} />
  </div>
}
