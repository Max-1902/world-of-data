import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import type { Fit, Residual, Scale } from '../../utils/countryStats'
import type { IndicatorMeta } from '../../services/countryIndicators'
import { ChartCanvas, chartBase, chartTooltip, useChartPalette } from './ChartCanvas'

/** Country scatter with fitted trend, named outliers, source years and click-through country selection. */
export function ScatterChart({ points, xs, ys, xMeta, yMeta, fit, over, under, onSelect }: {
  points: Residual[]
  xs: Scale
  ys: Scale
  xMeta: IndicatorMeta
  yMeta: IndicatorMeta
  fit: Fit
  over: Residual[]
  under: Residual[]
  onSelect?: (iso3: string) => void
}) {
  const palette = useChartPalette()
  const overSet = new Set(over.map(point => point.iso3))
  const underSet = new Set(under.map(point => point.iso3))
  const txs = points.map(point => point.tx), tys = points.map(point => point.ty)
  const xPad = (Math.max(...txs) - Math.min(...txs)) * 0.04 || 1
  const yPad = (Math.max(...tys) - Math.min(...tys)) * 0.06 || 1
  const xMin = points.length ? Math.min(...txs) - xPad : 0, xMax = points.length ? Math.max(...txs) + xPad : 1
  const yMin = points.length ? Math.min(...tys) - yPad : 0, yMax = points.length ? Math.max(...tys) + yPad : 1
  const named = new Set([0, 1, 2].flatMap(index => [over[index]?.iso3, under[index]?.iso3]).filter((iso): iso is string => !!iso))
  const ordered = [...points.filter(point => !overSet.has(point.iso3) && !underSet.has(point.iso3)), ...points.filter(point => overSet.has(point.iso3) || underSet.has(point.iso3))]
  const option = useMemo<EChartsOption>(() => ({
    ...chartBase(palette),
    grid: { left: 58, right: 18, top: 28, bottom: 46 },
    xAxis: {
      type: 'value', min: xMin, max: xMax, name: xMeta.label, nameLocation: 'middle', nameGap: 31,
      nameTextStyle: { color: palette.muted, fontSize: 10 },
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: palette.faint, fontSize: 10, hideOverlap: true, formatter: (value: number) => xMeta.format(xs.inv(value)) },
      splitLine: { show: true, lineStyle: { color: palette.grid, width: 1 } }, axisPointer: { show: true, label: { show: false } },
    },
    yAxis: {
      type: 'value', min: yMin, max: yMax, name: yMeta.label, nameLocation: 'middle', nameGap: 44, nameRotate: 90,
      nameTextStyle: { color: palette.muted, fontSize: 10 },
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: palette.faint, fontSize: 10, hideOverlap: true, formatter: (value: number) => yMeta.format(ys.inv(value)) },
      splitLine: { show: true, lineStyle: { color: palette.grid, width: 1 } }, axisPointer: { show: true, label: { show: false } },
    },
    axisPointer: { show: true, type: 'cross', lineStyle: { color: palette.faint, type: 'dashed' }, label: { backgroundColor: palette.surface2 } },
    tooltip: {
      ...chartBase(palette).tooltip, trigger: 'item',
      formatter: (raw: unknown) => {
        const entry = raw as { data?: Residual } | undefined
        const point = entry?.data
        return point ? chartTooltip(point.name, [
          { label: xMeta.short, value: `${xMeta.format(point.x)} · ${point.xYear}`, color: palette.series[0] },
          { label: yMeta.short, value: `${yMeta.format(point.y)} · ${point.yYear}`, color: overSet.has(point.iso3) ? palette.series[1] : underSet.has(point.iso3) ? palette.series[2] : palette.series[0] },
          { label: 'Trend expects', value: yMeta.format(point.expected) },
          { label: 'Distance', value: `${point.z >= 0 ? '+' : '−'}${Math.abs(point.z).toFixed(1)} σ` },
        ]) : ''
      },
    },
    series: [
      { type: 'line', name: 'Fitted trend', data: [[xMin, fit.intercept + fit.slope * xMin], [xMax, fit.intercept + fit.slope * xMax]], showSymbol: false, lineStyle: { color: palette.muted, width: 1.5, type: 'dashed' }, tooltip: { show: false }, z: 1 },
      {
        type: 'scatter', name: 'Countries',
        data: ordered.map(point => ({
          value: [point.tx, point.ty], ...point,
          symbolSize: overSet.has(point.iso3) || underSet.has(point.iso3) ? 9 : 6,
          itemStyle: { color: overSet.has(point.iso3) ? palette.series[1] : underSet.has(point.iso3) ? palette.series[2] : palette.series[0], opacity: overSet.has(point.iso3) || underSet.has(point.iso3) ? 1 : 0.72, borderColor: palette.surface, borderWidth: 1.5 },
          label: named.has(point.iso3) ? { show: true, formatter: point.name.length > 18 ? `${point.name.slice(0, 17)}…` : point.name, position: 'top', color: palette.text, fontSize: 9, textBorderColor: palette.surface, textBorderWidth: 3 } : { show: false },
        })),
        labelLayout: { hideOverlap: true },
        emphasis: { focus: 'self', scale: 1.5 }, z: 2,
      },
    ],
  } as EChartsOption), [fit.intercept, fit.slope, named, ordered, overSet, palette, points.length, underSet, xMax, xMeta, xMin, xs, yMax, yMeta, yMin, ys])

  if (!points.length) return <div className="viz-note">No country pairs are available for this comparison.</div>
  return <>
    <div className="viz-legend">
      <span><i className="sw bar" style={{ background: 'var(--series-1)', borderRadius: '50%' }} />Country</span>
      <span><i className="sw bar" style={{ background: 'var(--series-2)', borderRadius: '50%' }} />Furthest above trend</span>
      <span><i className="sw bar" style={{ background: 'var(--series-3)', borderRadius: '50%' }} />Furthest below trend</span>
      <span><i className="sw line" style={{ background: 'var(--text2)' }} />Trend</span>
    </div>
    <ChartCanvas option={option} height={270} ariaLabel={`Scatter of ${yMeta.label} against ${xMeta.label} for ${points.length} countries, with a fitted trend line. A table view lists every value.`} onClick={event => {
      const selected = event.data as Residual | undefined
      if (selected) onSelect?.(selected.iso3)
    }} />
  </>
}
