import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import { ChartCanvas, chartBase, chartTooltip, useChartPalette } from './ChartCanvas'

export interface XYPoint { key: string; x: number; y: number; label: string }

/** Scatter of one country's observations with a fitted OLS line and a label on the latest year. */
export function XYChart({ points, fit, xLabel, yLabel, fmtX, fmtY, ariaLabel }: {
  points: XYPoint[]
  fit?: { slope: number; intercept: number }
  xLabel: string
  yLabel: string
  fmtX: (v: number) => string
  fmtY: (v: number) => string
  ariaLabel: string
}) {
  const palette = useChartPalette()
  const xValues = points.map(point => point.x), yValues = points.map(point => point.y)
  const xPad = (Math.max(...xValues) - Math.min(...xValues)) * 0.08 || 1
  const yPad = (Math.max(...yValues) - Math.min(...yValues)) * 0.08 || 1
  const xMin = points.length ? Math.min(...xValues) - xPad : 0, xMax = points.length ? Math.max(...xValues) + xPad : 1
  const yMin = points.length ? Math.min(...yValues) - yPad : 0, yMax = points.length ? Math.max(...yValues) + yPad : 1
  const latest = points.length ? points.reduce((a, b) => b.key > a.key ? b : a) : undefined
  const option = useMemo<EChartsOption>(() => ({
    ...chartBase(palette),
    grid: { left: 58, right: 16, top: 16, bottom: 46 },
    xAxis: {
      type: 'value', min: xMin, max: xMax, name: xLabel, nameLocation: 'middle', nameGap: 32,
      nameTextStyle: { color: palette.muted, fontSize: 10 },
      axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: palette.faint, fontSize: 10, formatter: (value: number) => fmtX(value) },
      splitLine: { show: true, lineStyle: { color: palette.grid, width: 1 } }, axisPointer: { show: true, label: { show: false } },
    },
    yAxis: {
      type: 'value', min: yMin, max: yMax, name: yLabel, nameLocation: 'middle', nameGap: 43, nameRotate: 90,
      nameTextStyle: { color: palette.muted, fontSize: 10 },
      axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: palette.faint, fontSize: 10, formatter: (value: number) => fmtY(value) },
      splitLine: { show: true, lineStyle: { color: palette.grid, width: 1 } }, axisPointer: { show: true, label: { show: false } },
    },
    axisPointer: { type: 'cross', lineStyle: { color: palette.faint, type: 'dashed' }, label: { backgroundColor: palette.surface2 } },
    tooltip: {
      ...chartBase(palette).tooltip, trigger: 'item',
      formatter: (raw: unknown) => {
        const entry = raw as { data?: XYPoint } | undefined
        const point = entry?.data
        return point ? chartTooltip(point.label, [{ label: xLabel, value: fmtX(point.x), color: palette.series[0] }, { label: yLabel, value: fmtY(point.y), color: palette.series[0] }]) : ''
      },
    },
    series: [
      ...(fit ? [{ type: 'line', name: 'Fitted trend', data: [[xMin, fit.intercept + fit.slope * xMin], [xMax, fit.intercept + fit.slope * xMax]], showSymbol: false, lineStyle: { color: palette.series[1], width: 1.5, type: 'dashed' }, tooltip: { show: false }, z: 1 }] : []),
      { type: 'scatter', name: 'Observations', data: points.map(point => ({ value: [point.x, point.y], ...point, symbolSize: point === latest ? 9 : 7, itemStyle: { color: palette.series[0], opacity: 0.82, borderColor: palette.surface, borderWidth: 1.5 }, label: point === latest ? { show: true, formatter: point.label, position: 'top', color: palette.text, fontSize: 9, textBorderColor: palette.surface, textBorderWidth: 3 } : { show: false } })), labelLayout: { hideOverlap: true }, emphasis: { focus: 'self', scale: 1.45 }, z: 2 },
    ],
  } as EChartsOption), [fit, fmtX, fmtY, latest, palette, points, xLabel, xMax, xMin, yLabel, yMax, yMin])

  return points.length ? <ChartCanvas option={option} height={220} ariaLabel={ariaLabel} /> : <div className="viz-note">No overlapping years.</div>
}
