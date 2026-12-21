import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import { ChartCanvas, chartBase, chartTooltip, resolveChartColor, useChartPalette } from './ChartCanvas'
import { textWidth } from './format'

export interface RankItem { key: string; label: string; value: number; text: string; detail?: string }

/** Ranked horizontal bars with one shared comparison scale and direct value labels. */
export function RankChart({ items, ariaLabel, onSelect, sizeWith = items, color = 'var(--series-1)' }: {
  items: RankItem[]
  ariaLabel: string
  onSelect?: (key: string) => void
  sizeWith?: RankItem[]
  color?: string
}) {
  const palette = useChartPalette()
  const max = Math.max(...sizeWith.map(item => item.value), 1e-9)
  const maxLabel = Math.max(48, ...sizeWith.map(item => textWidth(item.label, 10)))
  const labelWidth = Math.round(Math.min(180, maxLabel + 10))
  const valueRoom = Math.max(...sizeWith.map(item => textWidth(item.text, 10)), 20) + 10
  const maxChars = Math.floor((labelWidth - 10) / (10 * 0.56))
  const resolvedColor = resolveChartColor(color, palette)
  const height = items.length * 22 + 8
  const option = useMemo<EChartsOption>(() => ({
    ...chartBase(palette),
    grid: { left: labelWidth, right: valueRoom + 4, top: 2, bottom: 4, containLabel: false },
    xAxis: { type: 'value', min: 0, max, show: false, splitLine: { show: false } },
    yAxis: {
      type: 'category', data: items.map(item => item.label), inverse: true,
      axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: false },
      axisLabel: { color: palette.muted, fontSize: 10, width: labelWidth - 14, overflow: 'truncate', formatter: (label: string) => label.length > maxChars ? `${label.slice(0, maxChars - 1)}…` : label },
    },
    tooltip: {
      ...chartBase(palette).tooltip, trigger: 'item',
      formatter: (raw: unknown) => {
        const entry = raw as { dataIndex?: number } | undefined
        const item = items[entry?.dataIndex ?? -1]
        return item ? chartTooltip(item.label, [{ value: item.text, color: resolvedColor, detail: item.detail }]) : ''
      },
    },
    series: [{
      type: 'bar', data: items.map(item => item.value), barWidth: 12, barMinHeight: 2,
      itemStyle: { color: resolvedColor, borderRadius: [0, 4, 4, 0] },
      emphasis: { itemStyle: { color: palette.accent, shadowBlur: 12, shadowColor: `${palette.accent}40` } },
      label: { show: true, position: 'right', distance: 5, color: palette.text, fontSize: 10, fontWeight: 600, formatter: (params: { dataIndex: number }) => items[params.dataIndex]?.text ?? '' },
    }],
  } as EChartsOption), [items, labelWidth, max, maxChars, palette, resolvedColor, valueRoom])

  return <ChartCanvas option={option} height={height} ariaLabel={ariaLabel} onClick={event => {
    const item = items[event.dataIndex ?? -1]
    if (item) onSelect?.(item.key)
  }} />
}
