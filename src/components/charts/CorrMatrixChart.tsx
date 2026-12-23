import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import type { CorrMatrix } from '../../utils/countryStats'
import { BELOW, ABOVE, NEUTRAL, NEUTRAL_LIGHT, divergingColor, inkOn } from '../../utils/vizPalette'
import { useActiveTheme } from '../../hooks/useTheme'
import { useElementWidth } from './useElementWidth'
import { ChartCanvas, chartBase, chartTooltip, useChartPalette } from './ChartCanvas'

const LABEL_W = 96

/** Spearman correlation matrix: every cell prints its value and can open the selected indicator pair. */
export function CorrMatrixChart({ matrix, labels, names, onPick }: {
  matrix: CorrMatrix
  labels: string[]
  names: string[]
  onPick?: (i: number, j: number) => void
}) {
  const [measure, width] = useElementWidth<HTMLDivElement>()
  const theme = useActiveTheme()
  const palette = useChartPalette()
  const neutral = theme === 'light' ? NEUTRAL_LIGHT : NEUTRAL
  const count = matrix.ids.length
  const cell = Math.max(19, Math.min(54, (width - LABEL_W - 18) / Math.max(1, count)))
  const height = 88 + count * cell + 26
  const option = useMemo<EChartsOption>(() => ({
    ...chartBase(palette),
    grid: { left: LABEL_W, right: 16, top: 88, bottom: 28 },
    xAxis: {
      type: 'category', data: labels, position: 'top',
      axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: false },
      axisLabel: { color: palette.muted, fontSize: cell > 40 ? 10 : 9, rotate: -45, interval: 0, margin: 14, hideOverlap: false },
    },
    yAxis: {
      type: 'category', data: labels, inverse: true,
      axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: false },
      axisLabel: { color: palette.muted, fontSize: cell > 40 ? 10 : 9, width: LABEL_W - 12, overflow: 'truncate' },
    },
    tooltip: {
      ...chartBase(palette).tooltip, trigger: 'item',
      formatter: (raw: unknown) => {
        const entry = raw as { data?: { i?: number; j?: number; rho?: number | null; n?: number } } | undefined
        const data = entry?.data
        if (!data || data.i === undefined || data.j === undefined) return ''
        const r = data.rho
        return chartTooltip(`${names[data.i]} × ${names[data.j]}`, [{ value: r == null ? 'Too few countries in common' : `ρ = ${r.toFixed(2)} · ${data.n} countries`, color: r == null ? palette.faint : divergingColor(r, neutral) }, ...(data.i !== data.j && r != null && onPick ? [{ value: 'Click to plot this pair' }] : [])])
      },
    },
    // ECharts refuses to draw a grid heatmap without a visualMap; every cell opts out of it and keeps its own colour
    visualMap: { show: false, min: -1, max: 1, seriesIndex: 0 },
    series: [{
      type: 'heatmap',
      data: matrix.rho.flatMap((row, i) => row.map((rho, j) => {
        const diagonal = i === j
        const fill = rho === null || diagonal ? null : divergingColor(rho, neutral)
        return {
          value: [j, i, rho ?? 0], i, j, rho, n: matrix.n[i][j], visualMap: false,
          itemStyle: { color: fill ?? (diagonal ? 'transparent' : palette.surface2), borderColor: diagonal ? palette.grid : palette.surface, borderWidth: diagonal ? 1 : 1.5, borderRadius: 3 },
          labelText: diagonal ? '1' : rho === null ? '–' : rho.toFixed(2).replace('0.', '.').replace('-', '−'),
          labelColor: diagonal ? palette.faint : fill && Math.abs(rho ?? 0) >= 0.3 ? inkOn(fill) : palette.muted,
        }
      })),
      label: { show: true, fontSize: cell > 40 ? 10 : cell > 28 ? 9 : 8, formatter: (params: { data?: { labelText?: string } }) => params.data?.labelText ?? '', color: palette.muted },
      emphasis: { itemStyle: { borderColor: palette.text, borderWidth: 1.5, shadowBlur: 9, shadowColor: `${palette.accent}40` } },
    }],
  } as EChartsOption), [cell, labels, matrix.n, matrix.rho, names, neutral, onPick, palette])

  return <div ref={measure} className="chart-measure">
    <ChartCanvas option={option} height={height} ariaLabel={`Spearman correlation matrix of ${count} country indicators. Each cell shows its coefficient; click a valid pair to plot it.`} onClick={event => {
      const data = event.data as { i?: number; j?: number; rho?: number | null } | undefined
      if (data && data.i !== undefined && data.j !== undefined && data.i !== data.j && data.rho != null) onPick?.(data.i, data.j)
    }} />
    <div className="viz-ramp" aria-hidden="true"><span>−1</span><i style={{ background: `linear-gradient(90deg, ${BELOW}, ${neutral}, ${ABOVE})` }} /><span>+1</span></div>
  </div>
}
