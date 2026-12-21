import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import { ChartCanvas, chartBase, chartTooltip, useChartPalette } from './ChartCanvas'
import { compact } from './format'

export interface BarItem { label: string; value: number; detail?: string }

/** High-DPI single-series columns with value labels for short series and dense hover readouts for long ones. */
export function BarsChart({ items, ariaLabel, unit, tickEvery = 1 }: { items: BarItem[]; ariaLabel: string; unit: string; tickEvery?: number }) {
  const palette = useChartPalette()
  const labelValues = items.length <= 10
  const option = useMemo<EChartsOption>(() => ({
    ...chartBase(palette),
    grid: { left: 40, right: 12, top: labelValues ? 22 : 12, bottom: 30, containLabel: false },
    xAxis: {
      type: 'category', data: items.map(item => item.label),
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: palette.faint, fontSize: 10, interval: 0, hideOverlap: true, formatter: (label: string, index: number) => index % tickEvery === 0 ? label : '' },
      splitLine: { show: false },
    },
    yAxis: {
      type: 'value', min: 0, minInterval: 1,
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: palette.faint, fontSize: 10, formatter: (value: number) => compact(value) },
      splitLine: { show: true, lineStyle: { color: palette.grid, width: 1 } },
    },
    tooltip: {
      ...chartBase(palette).tooltip, trigger: 'axis', axisPointer: { type: 'shadow' },
      formatter: (raw: unknown) => {
        const entry = (Array.isArray(raw) ? raw[0] : raw) as { dataIndex?: number } | undefined
        const item = items[entry?.dataIndex ?? -1]
        return item ? chartTooltip(item.label, [{ value: item.value.toLocaleString(), label: unit, color: palette.series[0], detail: item.detail }]) : ''
      },
    },
    series: [{
      type: 'bar', name: unit, data: items.map(item => item.value), barMaxWidth: 26,
      itemStyle: { color: palette.series[0], borderRadius: [4, 4, 0, 0] },
      emphasis: { itemStyle: { color: palette.accent, shadowBlur: 14, shadowColor: `${palette.accent}40` } },
      label: labelValues ? { show: true, position: 'top', color: palette.text, fontSize: 10, fontWeight: 600, formatter: (p: { value: number }) => p.value > 0 ? compact(p.value) : '' } : { show: false },
    }],
  } as EChartsOption), [items, labelValues, palette, tickEvery, unit])

  return <ChartCanvas option={option} height={160} ariaLabel={`${ariaLabel} Interactive Canvas chart; all values are available in the table view.`} />
}
