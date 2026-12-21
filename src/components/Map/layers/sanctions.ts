import { useEffect } from 'react'
import mapboxgl from 'mapbox-gl'
import { SANCTIONED_COUNTRIES, SANCTION_COLORS, SANCTIONS_BY_ISO2, type SanctionSeverity } from '../../../services/sanctions'
import type { LayerCtx } from './types'
import type { MapHandle, MapViewProps } from '../types'
import { markFeatureClick } from './countryClick'

/** Stronger fill and a heavier outline for harsher regimes; the ordering is the same one the colour ramp encodes. */
export const SANCTION_FILL_OPACITY: Record<SanctionSeverity, number> = { critical: 0.45, high: 0.38, medium: 0.32, low: 0.28 }
export const SANCTION_LINE_WIDTH: Record<SanctionSeverity, number> = { critical: 3.2, high: 2.4, medium: 1.8, low: 1.2 }

export function addSanctionsLayers(map: mapboxgl.Map, ctx: LayerCtx): void {
  const { popupRef } = ctx
  // ── Sanctions country fill layer ─────────────────────────────────────
  map.addSource('sanctions-countries', {
    type: 'vector',
    url:  'mapbox://mapbox.country-boundaries-v1',
  })
  map.addLayer({
    id: 'sanctions-fill', type: 'fill',
    source: 'sanctions-countries',
    'source-layer': 'country_boundaries',
    paint: {
      'fill-color': [
        'match', ['get', 'iso_3166_1'],
        ...SANCTIONED_COUNTRIES.flatMap(c => [c.iso2, SANCTION_COLORS[c.severity]]),
        'transparent',
      ],
      // severity is also carried by how strongly the country is filled and how heavy its outline is, not by hue alone
      'fill-opacity': ['match', ['get', 'iso_3166_1'], ...SANCTIONED_COUNTRIES.flatMap(c => [c.iso2, SANCTION_FILL_OPACITY[c.severity]]), 0],
    },
    layout: { visibility: 'none' },
  } as Parameters<typeof map.addLayer>[0])
  map.addLayer({
    id: 'sanctions-outline', type: 'line',
    source: 'sanctions-countries',
    'source-layer': 'country_boundaries',
    paint: {
      'line-color': [
        'match', ['get', 'iso_3166_1'],
        ...SANCTIONED_COUNTRIES.flatMap(c => [c.iso2, SANCTION_COLORS[c.severity]]),
        'transparent',
      ],
      'line-width': ['match', ['get', 'iso_3166_1'], ...SANCTIONED_COUNTRIES.flatMap(c => [c.iso2, SANCTION_LINE_WIDTH[c.severity]]), 1],
      'line-opacity': 0.85,
    },
    layout: { visibility: 'none' },
  } as Parameters<typeof map.addLayer>[0])

  // Sanctions click popup (via map markers instead of vector tile click to get full data)
  map.on('click', 'sanctions-fill', (e) => {
    const iso2 = e.features?.[0]?.properties?.iso_3166_1 as string | undefined
    if (!iso2) return
    const c = SANCTIONS_BY_ISO2[iso2]
    if (!c) return
    const sevColor = SANCTION_COLORS[c.severity as keyof typeof SANCTION_COLORS] || '#888'
    const html = `<div style="padding:10px;font-family:'Inter',-apple-system,sans-serif;min-width:230px;max-width:280px;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;padding-bottom:5px;border-bottom:1px solid var(--border);">
        <span style="font-size:13px;font-weight:800;color:var(--text1);">${c.name}</span>
        <span style="font-size:10px;font-weight:700;letter-spacing:.1em;color:${sevColor};border:1px solid ${sevColor}55;padding:1px 5px;">${c.severity.toUpperCase()}</span>
      </div>
      <div style="font-size:11px;color:var(--text2);line-height:1.55;margin-bottom:7px;">${c.summary}</div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:5px;">
        ${c.regimes.map((r: string) => `<span style="font-size:10px;border:1px solid color-mix(in srgb, var(--green) 33%, transparent);background:var(--green-soft);color:var(--green);padding:0 4px;">${r}</span>`).join('')}
      </div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;">
        ${c.categories.map((cat: string) => `<span style="font-size:10px;border:1px solid color-mix(in srgb, var(--amber) 33%, transparent);background:var(--amber-soft);color:var(--amber);padding:0 4px;">${cat.replace('_',' ')}</span>`).join('')}
      </div>
      ${c.since ? `<div style="margin-top:5px;font-size:10px;color:var(--text3);">Since: ${c.since}${c.totalDesignations ? ` · ~${c.totalDesignations.toLocaleString()} designations` : ''}</div>` : ''}
    </div>`
    if (popupRef.current) popupRef.current.remove()
    popupRef.current = new mapboxgl.Popup({ maxWidth: '300px', className: 'cy-popup' })
      .setLngLat(e.lngLat)
      .setHTML(html)
      .addTo(map)
    markFeatureClick(map)
  })
  map.on('mouseenter', 'sanctions-fill', () => { map.getCanvas().style.cursor = 'crosshair' })
  map.on('mouseleave', 'sanctions-fill', () => { map.getCanvas().style.cursor = '' })
}

/** Sanctions layer visibility */
export function useSanctionsVisibility({ mapRef, layersReadyRef, mapReady }: MapHandle, { showSanctions }: Pick<MapViewProps, 'showSanctions'>) {
  // ── Sanctions layer visibility ─────────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current
    if (!map || !layersReadyRef.current) return
    const vis = showSanctions ? 'visible' : 'none'
    if (map.getLayer('sanctions-fill'))    map.setLayoutProperty('sanctions-fill',    'visibility', vis)
    if (map.getLayer('sanctions-outline')) map.setLayoutProperty('sanctions-outline', 'visibility', vis)
  }, [showSanctions, mapReady])
}
