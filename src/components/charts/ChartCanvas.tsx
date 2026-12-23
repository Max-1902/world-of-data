import { useEffect, useMemo, useRef, useState } from 'react'
import type { EChartsOption } from 'echarts'
import type { EChartsType } from 'echarts/core'
import { useActiveTheme } from '../../hooks/useTheme'

export interface ChartPalette {
  text: string
  muted: string
  faint: string
  grid: string
  gridStrong: string
  surface: string
  surface2: string
  accent: string
  series: string[]
}

const FALLBACK: ChartPalette = {
  text: '#edf6ff', muted: '#9cb3c5', faint: '#7490a6', grid: '#14283a', gridStrong: '#23415a',
  surface: '#091520', surface2: '#0d1c2b', accent: '#18c9f4',
  series: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181'],
}

export function chartPalette(): ChartPalette {
  if (typeof document === 'undefined') return FALLBACK
  const styles = getComputedStyle(document.documentElement)
  const value = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback
  return {
    text: value('--text1', FALLBACK.text), muted: value('--text2', FALLBACK.muted), faint: value('--text3', FALLBACK.faint),
    grid: value('--border', FALLBACK.grid), gridStrong: value('--border-strong', FALLBACK.gridStrong),
    surface: value('--surface', FALLBACK.surface), surface2: value('--surface2', FALLBACK.surface2),
    accent: value('--accent', FALLBACK.accent),
    series: [1, 2, 3, 4, 5].map((n, i) => value(`--series-${n}`, FALLBACK.series[i])),
  }
}

/** Canvas colours are snapshots, so redraw charts when the document theme changes. */
export function useChartPalette(): ChartPalette {
  const theme = useActiveTheme()
  return useMemo(chartPalette, [theme])
}

export function resolveChartColor(color: string, palette: ChartPalette): string {
  const token = color.match(/^var\((--series-[1-5])\)$/)?.[1]
  if (!token) return color
  const index = Number(token.slice(-1)) - 1
  return palette.series[index] ?? color
}

export function chartBase(p: ChartPalette): EChartsOption {
  return {
    animationDuration: 240,
    animationDurationUpdate: 450,
    animationEasingUpdate: 'cubicInOut',
    animationEasing: 'cubicOut',
    textStyle: { fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif', color: p.muted },
    grid: { left: 44, right: 16, top: 14, bottom: 26, containLabel: false },
    tooltip: {
      trigger: 'axis',
      confine: true,
      appendTo: 'body',
      backgroundColor: p.surface2,
      borderColor: p.gridStrong,
      borderWidth: 1,
      padding: [9, 11],
      textStyle: { color: p.text, fontSize: 11, lineHeight: 18, fontFamily: 'Inter, -apple-system, sans-serif' },
      // Follow the pointer directly: ECharts' default 0.4s glide makes the box trail behind the cursor.
      transitionDuration: 0,
      // No backdrop-filter: the background is opaque anyway, and a blur re-composited on every pointer move is wasted work.
      extraCssText: 'border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,.24);',
      axisPointer: { type: 'line', snap: true, lineStyle: { color: p.faint, width: 1, type: 'dashed' } },
    },
    aria: { enabled: true, label: { description: 'Interactive chart. A full data table is available in the Chart / Table control.' }, decal: { show: true } },
  }
}

export function escapeChartText(value: unknown): string {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
  return String(value ?? '').replace(/[&<>"']/g, ch => entities[ch] ?? ch)
}

export function chartTooltip(title: unknown, rows: Array<{ label?: unknown; value: unknown; color?: string; detail?: unknown }>) {
  const heading = `<div style="font-size:11px;color:var(--text2);margin-bottom:4px">${escapeChartText(title)}</div>`
  const body = rows.map(row => `<div style="display:flex;align-items:baseline;gap:8px;line-height:1.55">${row.color ? `<i style="width:7px;height:7px;flex:0 0 7px;border-radius:50%;background:${row.color}"></i>` : ''}<b style="font-variant-numeric:tabular-nums;color:var(--text1)">${escapeChartText(row.value)}</b>${row.label ? `<span style="color:var(--text2)">${escapeChartText(row.label)}</span>` : ''}</div>${row.detail ? `<div style="font-size:10px;color:var(--text3);margin-left:15px">${escapeChartText(row.detail)}</div>` : ''}`).join('')
  return heading + body
}

/**
 * A value-level fingerprint of an option. Parents often rebuild an identical option on every render
 * (inline arrays, polling hooks); comparing fingerprints lets the canvas skip the full rebuild, which
 * would otherwise replay the draw-in animation and make the chart flicker while nothing changed.
 * Functions are compared by source, so a formatter whose code is the same but whose closure changed
 * is still refreshed by the cheap merge path below.
 */
export function optionSignature(option: EChartsOption): string {
  return JSON.stringify(option, (_key, value: unknown) => typeof value === 'function' ? `fn:${String(value)}` : value)
}

const COMPONENT_ARRAYS = new Set(['series', 'xAxis', 'yAxis', 'grid', 'dataZoom', 'visualMap'])

/**
 * The option's shape with every value left out: which keys exist, and how many series/axes there are.
 * Two options with the same shape can be merged into one another and leave nothing stale behind, because
 * every key the old option set is set again by the new one; ECharts then animates from old values to new.
 * Nested data arrays are replaced wholesale on merge, so only their presence counts, not their length.
 */
export function optionShape(option: unknown, key = ''): string {
  if (Array.isArray(option)) return COMPONENT_ARRAYS.has(key) ? `[${option.map(item => optionShape(item)).join(',')}]` : '[]'
  if (option && typeof option === 'object') return `{${Object.keys(option).filter(k => (option as Record<string, unknown>)[k] !== undefined).sort().map(k => `${k}:${optionShape((option as Record<string, unknown>)[k], k)}`).join(',')}}`
  return option === null ? 'null' : typeof option === 'function' ? 'fn' : '·'
}

export interface ChartClickEvent {
  componentType?: string
  seriesType?: string
  seriesIndex?: number
  dataIndex?: number
  data?: unknown
  value?: unknown
  name?: string
}

/** Shared, theme-aware Canvas surface. Options remain owned by each chart so their data semantics stay explicit. */
export function ChartCanvas({ option, height, ariaLabel, onClick, className = '' }: {
  option: EChartsOption
  height: number
  ariaLabel: string
  onClick?: (event: ChartClickEvent) => void
  className?: string
}) {
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  const instance = useRef<EChartsType | null>(null)
  const onClickRef = useRef(onClick)
  const optionRef = useRef(option)
  const signatureRef = useRef<string | null>(null)
  const shapeRef = useRef<string | null>(null)
  onClickRef.current = onClick
  optionRef.current = option

  useEffect(() => {
    if (!element) return
    let cancelled = false
    let chart: EChartsType | null = null
    let resize: ResizeObserver | null = null
    let handleWindowResize: (() => void) | null = null
    let ownerWindow: (Window & typeof globalThis) | null = null
    const handleClick = (event: ChartClickEvent) => onClickRef.current?.(event)
    void import('./echartsRuntime').then(({ createChart }) => {
      if (cancelled) return
      ownerWindow = element.ownerDocument.defaultView ?? window
      const reducedMotion = ownerWindow.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      chart = createChart(element, element.clientWidth || 320, element.clientHeight || Number.parseFloat(element.style.height) || 180)
      instance.current = chart
      chart.setOption({ ...optionRef.current, animation: !reducedMotion }, { notMerge: true, lazyUpdate: true })
      signatureRef.current = optionSignature(optionRef.current)
      shapeRef.current = optionShape(optionRef.current)
      const Resize = ownerWindow.ResizeObserver ?? (typeof ResizeObserver === 'undefined' ? undefined : ResizeObserver)
      // Pass the measured size: a chart created with a fixed width keeps it on a bare resize(), so it
      // would never follow its container again (it overflowed its card after a layout change).
      const fit = () => { if (element.clientWidth > 0 && element.clientHeight > 0) chart?.resize({ width: element.clientWidth, height: element.clientHeight }) }
      resize = Resize ? new Resize(fit) : null
      resize?.observe(element)
      if (!resize) {
        handleWindowResize = fit
        ownerWindow.addEventListener('resize', handleWindowResize)
      }
      chart.on('click', handleClick)
    })
    return () => {
      cancelled = true
      resize?.disconnect()
      if (handleWindowResize && ownerWindow) ownerWindow.removeEventListener('resize', handleWindowResize)
      chart?.off('click', handleClick)
      chart?.dispose()
      if (instance.current === chart) {
        instance.current = null
        signatureRef.current = null
        shapeRef.current = null
      }
    }
    // The container instance has a separate option effect below so listeners stay stable across data changes.
  }, [element])

  useEffect(() => {
    const chart = instance.current
    if (!chart) return
    const ownerWindow = element?.ownerDocument.defaultView ?? window
    const reducedMotion = ownerWindow.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const signature = optionSignature(option)
    if (signature === signatureRef.current) {
      // Same values: merge in place so fresh formatter closures apply, without tearing the chart down. Leave
      // `animation` as it is: this often lands in the same frame as a real update, and switching it off here
      // would cancel that update's transition. Merging identical values moves nothing either way.
      chart.setOption(option, { lazyUpdate: true, silent: true })
      return
    }
    signatureRef.current = signature
    const shape = optionShape(option)
    // Same shape, new values (another country, another indicator): merge, so the lines and bars move to their new
    // positions. A different shape (a series added or dropped, a key removed) is rebuilt, so nothing old lingers.
    const morph = shape === shapeRef.current
    shapeRef.current = shape
    chart.setOption({ ...option, animation: !reducedMotion }, morph ? { lazyUpdate: true } : { notMerge: true, lazyUpdate: true })
  }, [option, element])

  return <div ref={setElement} className={`chart-canvas ${className}`} style={{ width: '100%', height }} role="img" aria-label={ariaLabel} />
}
