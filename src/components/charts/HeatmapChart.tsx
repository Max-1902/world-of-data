import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import type { Matrix } from '../../utils/dataAnalytics'
import { sequentialColor, SEQUENTIAL } from '../../utils/vizPalette'
import { ChartCanvas, chartBase, chartTooltip, useChartPalette } from './ChartCanvas'
import { textWidth } from './format'

/** Time-bucket heatmap. Square-root scaling protects the lower values, and row clicks remain selectable. */
export function HeatmapChart({ matrix, unit, fmtCol, onRowClick, ariaLabel }: {
  matrix: Matrix
  unit: string
  fmtCol: (t: number) => string
  onRowClick?: (row: string) => void
  ariaLabel: string
}) {
  const palette = useChartPalette()
  const labelWidth = Math.min(150, Math.max(58, ...matrix.rows.map(row => textWidth(row, 10))) + 12)
  const maxChars = Math.floor((labelWidth - 10) / (10 * 0.56))
  const mid = Math.floor((matrix.cols.length - 1) / 2)
  const showColumn = (index: number) => index === 0 || index === mid || index === matrix.cols.length - 1
  const height = 28 + matrix.rows.length * 19
  const option = useMemo<EChartsOption>(() => ({
    ...chartBase(palette),
    grid: { left: labelWidth, right: 12, top: 8, bottom: 24, containLabel: false },
    xAxis: {
      type: 'category', data: matrix.cols.map(fmtCol),
      axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: false },
      axisLabel: { color: palette.faint, fontSize: 9, interval: 0, formatter: (_: string, index: number) => showColumn(index) ? fmtCol(matrix.cols[index]) : '' },
    },
    yAxis: {
      type: 'category', data: matrix.rows, inverse: true,
      axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: false },
      axisLabel: { color: palette.muted, fontSize: 10, width: labelWidth - 14, overflow: 'truncate', formatter: (label: string) => label.length > maxChars ? `${label.slice(0, maxChars - 1)}…` : label },
    },
    tooltip: {
      ...chartBase(palette).tooltip, trigger: 'item',
      formatter: (raw: unknown) => {
        const entry = raw as { data?: { row?: string; column?: number; raw?: number } } | undefined
        const cell = entry?.data
        return cell ? chartTooltip(cell.row, [{ value: (cell.raw ?? 0).toLocaleString(), label: `${unit} · ${fmtCol(cell.column ?? matrix.cols[0])}`, color: sequentialColor(Math.sqrt((cell.raw ?? 0) / (matrix.max || 1))) }]) : ''
      },
    },
    // ECharts refuses to draw a grid heatmap without a visualMap; every cell opts out of it and keeps its own colour
    visualMap: { show: false, min: 0, max: matrix.max || 1, seriesIndex: 0 },
    series: [{
      type: 'heatmap', data: matrix.cells.flatMap((row, rowIndex) => row.map((value, colIndex) => ({
        value: [colIndex, rowIndex, value], row: matrix.rows[rowIndex], column: matrix.cols[colIndex], raw: value, visualMap: false,
        itemStyle: { color: value > 0 ? sequentialColor(Math.sqrt(value / (matrix.max || 1))) : palette.surface2, borderColor: palette.surface, borderWidth: 1, borderRadius: 2 },
      }))),
      emphasis: { itemStyle: { borderColor: palette.text, borderWidth: 1.5, shadowBlur: 8, shadowColor: `${palette.accent}40` } },
      progressive: 0,
    }],
  } as EChartsOption), [fmtCol, labelWidth, matrix, maxChars, palette])

  return <>
    <ChartCanvas option={option} height={height} ariaLabel={`${ariaLabel} Click a row to filter by it.`} onClick={event => {
      const cell = event.data as { row?: string } | undefined
      if (cell?.row) onRowClick?.(cell.row)
    }} />
    <div className="viz-ramp" aria-hidden="true"><span>0</span><i style={{ background: `linear-gradient(90deg, ${SEQUENTIAL.join(',')})` }} /><span>{matrix.max.toLocaleString()} {unit}</span></div>
  </>
}
