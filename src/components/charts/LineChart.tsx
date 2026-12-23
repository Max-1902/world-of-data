import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import { niceTicks } from '../../utils/countryStats'
import { ChartCanvas, chartBase, chartTooltip, resolveChartColor, useChartPalette } from './ChartCanvas'

export interface LinePoint { t: number; v: number }
export interface LineSeries {
  key: string
  label: string
  /** A CSS colour token, e.g. var(--series-1); assigned in a fixed order. */
  color: string
  points: LinePoint[]
  dashed?: boolean
  /** A dot on every observation, so individual values can be picked out. */
  markers?: boolean
}
/** A shaded range between two lines (e.g. a forecast interval), drawn as a light wash by default. */
export interface LineArea { key: string; label: string; color: string; points: { t: number; lo: number; hi: number }[]; opacity?: number }
export interface RefLine { v: number; label: string }
export interface Band { from: number; to: number; label: string; opacity?: number }

const YEAR_MS = 365.25 * 86_400_000

/** Gap threshold: a jump of more than 1.5× the series' typical step breaks the line instead of bridging missing data. */
function segments(pts: LinePoint[]): LinePoint[][] {
  if (pts.length < 2) return pts.length ? [pts] : []
  const steps = pts.slice(1).map((p, i) => p.t - pts[i].t).sort((a, b) => a - b)
  const step = steps[Math.floor(steps.length / 2)]
  const out: LinePoint[][] = [[pts[0]]]
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].t - pts[i - 1].t > step * 1.5) out.push([])
    out[out.length - 1].push(pts[i])
  }
  return out
}

/** Time-series lines with one shared y-axis, honest gaps, reference bands and an observed/forecast boundary. */
export function LineChart({ series, areas = [], xKind, fmtY, fmtX, refLines = [], bands = [], forecastBoundary, observedLabel = 'Observed', projectedLabel = 'Forecast', height = 170, ariaLabel }: {
  series: LineSeries[]
  areas?: LineArea[]
  xKind: 'year' | 'time'
  fmtY: (v: number) => string
  fmtX?: (t: number) => string
  refLines?: RefLine[]
  bands?: Band[]
  forecastBoundary?: number
  observedLabel?: string
  projectedLabel?: string
  height?: number
  ariaLabel: string
}) {
  const palette = useChartPalette()
  // Memoised so the option below is only rebuilt when the data actually changes, not on every render.
  const all = useMemo(() => [...series.flatMap(s => s.points), ...areas.flatMap(a => a.points.flatMap(p => [{ t: p.t, v: p.lo }, { t: p.t, v: p.hi }]))], [series, areas])
  const xs = useMemo(() => [...new Set(all.map(p => p.t))].sort((a, b) => a - b), [all])
  const option = useMemo<EChartsOption>(() => {
    if (!xs.length) return chartBase(palette)
    const fx = fmtX ?? ((t: number) => xKind === 'year' ? String(t) : new Date(t).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }))
    const values = [...all.map(p => p.v), ...refLines.map(r => r.v)]
    let lo = Math.min(...values), hi = Math.max(...values)
    if (lo === hi) { lo -= Math.abs(lo) * 0.1 || 1; hi += Math.abs(hi) * 0.1 || 1 }
    const pad = (hi - lo) * 0.06
    const ticks = niceTicks('linear', lo - pad, hi + pad)
    const yMin = Math.min(lo - pad, ticks[0]), yMax = Math.max(hi + pad, ticks[ticks.length - 1])
    const xMin = xs[0], xMax = xs[xs.length - 1]
    const tolerance = xKind === 'year' ? 0.5 : YEAR_MS / 24
    const zoomable = xs.length > 30
    const lineOptions: Record<string, unknown>[] = []

    for (const area of areas) {
      const byTime = new Map(area.points.map(point => [point.t, point]))
      const stack = `interval-${area.key}`
      // 'all': the default stacks only values of the same sign, which drew a range with a negative lower end from zero up
      const common = { type: 'line', stack, stackStrategy: 'all', symbol: 'none', connectNulls: false, emphasis: { disabled: true }, z: 1 }
      lineOptions.push({ ...common, name: `interval-low-${area.key}`, data: xs.map(t => [t, byTime.get(t)?.lo ?? null]), lineStyle: { opacity: 0 }, itemStyle: { opacity: 0 }, areaStyle: { opacity: 0 }, tooltip: { show: false } })
      lineOptions.push({ ...common, name: `interval-range-${area.key}`, data: xs.map(t => { const point = byTime.get(t); return [t, point ? point.hi - point.lo : null] }), lineStyle: { opacity: 0 }, itemStyle: { opacity: 0 }, areaStyle: { color: resolveChartColor(area.color, palette), opacity: area.opacity ?? 0.12 }, tooltip: { show: false } })
    }

    for (const current of series) {
      const broken: Array<[number, number | null]> = []
      for (const segment of segments(current.points)) {
        if (broken.length) broken.push([segment[0].t, null])
        broken.push(...segment.map(point => [point.t, point.v] as [number, number]))
      }
      const color = resolveChartColor(current.color, palette)
      lineOptions.push({
        type: 'line', name: current.label, data: broken, connectNulls: false,
        showSymbol: !!current.markers, symbol: 'circle', symbolSize: current.markers ? 5 : 0,
        lineStyle: { color, width: 2, type: current.dashed ? 'dashed' : 'solid', cap: 'round' },
        itemStyle: { color, borderColor: palette.surface, borderWidth: 1.5 },
        emphasis: { focus: 'series', scale: 1.45 }, z: 3,
      })
    }

    if (lineOptions.length && (refLines.length || bands.length || forecastBoundary !== undefined)) {
      const firstVisible = lineOptions.find(s => s.type === 'line' && !String(s.name).startsWith('interval-'))
      if (firstVisible) {
        firstVisible.markLine = {
          silent: true, symbol: 'none', lineStyle: { color: palette.muted, width: 1, type: 'dashed' },
          label: { color: palette.muted, fontSize: 10, position: 'insideEndTop' },
          data: [
            ...refLines.map(r => ({ yAxis: r.v, name: r.label, label: { formatter: r.label } })),
            ...(forecastBoundary === undefined ? [] : [{ xAxis: forecastBoundary, name: `${observedLabel} / ${projectedLabel}`, label: { formatter: `${observedLabel}  ·  ${projectedLabel}`, position: 'end', distance: 6 } }]),
          ],
        }
        if (bands.length) firstVisible.markArea = {
          silent: true, itemStyle: { color: palette.faint, opacity: 0.1 }, label: { show: false },
          data: bands.map(b => [{ xAxis: b.from, name: b.label, itemStyle: { opacity: b.opacity ?? 0.1 } }, { xAxis: b.to }]),
        }
      }
    }

    return {
      ...chartBase(palette),
      grid: { left: 48, right: 18, top: forecastBoundary === undefined ? 14 : 28, bottom: zoomable ? 42 : 28, containLabel: false },
      xAxis: {
        type: 'value', min: xMin, max: xMax === xMin ? xMin + (xKind === 'year' ? 1 : YEAR_MS / 12) : xMax,
        minInterval: xKind === 'year' ? 1 : undefined,
        axisLine: { show: false }, axisTick: { show: false },
        axisLabel: { color: palette.faint, fontSize: 10, hideOverlap: true, formatter: (value: number) => xKind === 'year' ? String(Math.round(value)) : new Date(value).getUTCFullYear() },
        splitLine: { show: false }, axisPointer: { show: true, label: { show: false } },
      },
      yAxis: {
        type: 'value', min: yMin, max: yMax,
        interval: ticks.length > 1 ? ticks[1] - ticks[0] : undefined,
        ...{
          axisLine: { show: false }, axisTick: { show: false },
          axisLabel: { color: palette.faint, fontSize: 10, formatter: (value: number) => fmtY(value) },
          splitLine: { show: true, lineStyle: { color: palette.grid, width: 1 } },
        },
      },
      axisPointer: { link: [{ xAxisIndex: 'all' }], snap: true, lineStyle: { color: palette.faint, type: 'dashed' } },
      ...(zoomable ? { dataZoom: [
        { type: 'inside', xAxisIndex: 0, filterMode: 'none', zoomOnMouseWheel: false, moveOnMouseMove: true, moveOnMouseWheel: false },
        { type: 'slider', xAxisIndex: 0, height: 12, bottom: 3, showDetail: false, showDataShadow: false, borderColor: 'transparent', backgroundColor: palette.surface2, fillerColor: `${palette.accent}30`, handleSize: 8, handleStyle: { color: palette.accent, borderColor: palette.accent }, dataBackground: { lineStyle: { color: palette.faint, opacity: 0.18 }, areaStyle: { color: palette.faint, opacity: 0.08 } }, selectedDataBackground: { lineStyle: { color: palette.accent, opacity: 0.35 }, areaStyle: { color: palette.accent, opacity: 0.12 } }, textStyle: { color: palette.faint } },
      ] } : {}),
      tooltip: {
        ...chartBase(palette).tooltip,
        trigger: 'axis',
        formatter: (raw: unknown) => {
          const first = (Array.isArray(raw) ? raw[0] : raw) as { axisValue?: number; value?: unknown } | undefined
          const t = Number(first?.axisValue ?? (Array.isArray(first?.value) ? first.value[0] : first?.value))
          if (!Number.isFinite(t)) return ''
          const rows = series.flatMap(current => {
            const point = current.points.reduce<LinePoint | null>((best, candidate) => !best || Math.abs(candidate.t - t) < Math.abs(best.t - t) ? candidate : best, null)
            return point && Math.abs(point.t - t) <= tolerance ? [{ label: current.label, color: resolveChartColor(current.color, palette), value: fmtY(point.v) }] : []
          })
          for (const area of areas) {
            const point = area.points.find(candidate => Math.abs(candidate.t - t) <= tolerance)
            if (point) rows.push({ label: area.label, color: resolveChartColor(area.color, palette), value: `${fmtY(point.lo)} to ${fmtY(point.hi)}` })
          }
          for (const band of bands) if (t >= band.from && t <= band.to) rows.push({ label: '', color: palette.faint, value: band.label })
          return chartTooltip(fx(t), rows)
        },
      },
      series: lineOptions,
    } as EChartsOption
  }, [all, areas, bands, fmtX, fmtY, forecastBoundary, observedLabel, palette, projectedLabel, refLines, series, xKind, xs])

  if (!xs.length) return <div className="viz-note">No data for this period.</div>
  return <ChartCanvas option={option} height={height} ariaLabel={`${ariaLabel}${forecastBoundary === undefined ? '' : ` A vertical rule separates ${observedLabel} from ${projectedLabel}.`} The chart supports a shared crosshair and accessible table view.`} />
}
