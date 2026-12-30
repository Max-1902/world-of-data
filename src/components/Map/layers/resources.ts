import { useEffect } from 'react'
import mapboxgl from 'mapbox-gl'
import { fetchResourceRents } from '../../../services/resources'
import type { LayerCtx } from './types'
import type { MapHandle, MapViewProps } from '../types'
import { markFeatureClick } from './countryClick'

export function addResourcesLayers(map: mapboxgl.Map, ctx: LayerCtx): void {
  const { popupRef } = ctx
  // ── Critical minerals / resources country fill layer ────────────────
  map.addSource('resources-countries', {
    type: 'vector',
    url:  'mapbox://mapbox.country-boundaries-v1',
  })
  map.addLayer({
    id: 'resources-fill', type: 'fill',
    source: 'resources-countries',
    'source-layer': 'country_boundaries',
    // one flat tint: every country is clickable, and the figures are in the popup
    paint: { 'fill-color': '#d97706', 'fill-opacity': 0.12 },
    layout: { visibility: 'none' },
  } as Parameters<typeof map.addLayer>[0])
  map.addLayer({
    id: 'resources-outline', type: 'line',
    source: 'resources-countries',
    'source-layer': 'country_boundaries',
    paint: { 'line-color': '#d97706', 'line-width': 1, 'line-opacity': 0.4 },
    layout: { visibility: 'none' },
  } as Parameters<typeof map.addLayer>[0])

  map.on('click', 'resources-fill', (e) => {
    const feat = e.features?.[0]
    const iso2 = feat?.properties?.iso_3166_1 as string | undefined
    if (!iso2) return
    const nameEn = (feat?.properties?.name_en as string | undefined) || iso2
    const muted = (t: string) => `<div style="font-size:11px;color:var(--text3);">${t}</div>`
    const head = (t: string) => `<div style="font-size:11px;font-weight:700;color:var(--text1);margin:8px 0 3px;">${t}</div>`
    const line = (l: string, v: string, extra = '') => `<div style="display:flex;justify-content:space-between;gap:10px;font-size:11px;color:var(--text2);margin-bottom:2px;"><span>${l}</span><span style="white-space:nowrap;"><b style="color:var(--text1);">${v}</b>${extra}</span></div>`
    let mining = muted('Loading mineral output…')
    let rentRows = muted('Loading…')
    const html = () => `<div style="padding:10px;font-family:'Inter',-apple-system,sans-serif;min-width:250px;max-width:320px;max-height:400px;overflow-y:auto;">
      <div style="font-size:13px;font-weight:700;color:var(--text1);">${nameEn}</div>${mining}${head('Resource rents, % of GDP (World Bank)')}${rentRows}</div>`

    if (popupRef.current) popupRef.current.remove()
    const popup = popupRef.current = new mapboxgl.Popup({ maxWidth: '340px', className: 'cy-popup' }).setLngLat(e.lngLat).setHTML(html()).addTo(map)
    markFeatureClick(map)
    // the user may have clicked elsewhere while a source was loading
    const refresh = () => { if (popupRef.current === popup) popup.setHTML(html()) }

    void (async () => {
      try {
        const m = await import('../../../services/minerals') // loaded on first click: the USGS snapshot is 200 KB
        const latest = await m.fetchLatestMining()
        const output = latest?.byCountry.get(iso2) ?? []
        const top = output.slice(0, 12)
        const reserves = m.usgsMinerals(iso2).flatMap(x => x.reserves.filter(r => typeof r.y['2025'] === 'number').map(r => ({ label: x.mineral + r.s.replace(/^.*?reserves/i, ''), r, share: m.usgsShare(r, '2025') })))
          .sort((a, b) => (b.share ?? -1) - (a.share ?? -1)).slice(0, 8)
        mining = (!latest ? head('Mineral output') + muted('The British Geological Survey could not be reached.')
          : !output.length ? head(`Mineral output, ${latest.year}`) + muted('None listed by the British Geological Survey.')
          : head(`Mineral output, ${latest.year}`) + top.map(r => line(r.label, m.formatAmount(r.value, r.unit), r.share === null ? '' : ` · ${m.formatShare(r.share)} of world`)).join('')
            + (output.length > top.length ? muted(`and ${output.length - top.length} more: see the Minerals & Mining panel`) : '') + muted(m.BGS_CREDIT))
          + (reserves.length ? head('Largest reserves by world share (USGS 2026)') + reserves.map(x => line(x.label, m.formatUsgs(x.r.y['2025'], x.r.u), x.share === null ? '' : ` · ${m.formatShare(x.share)} of world`)).join('') : '')
      } catch { mining = muted('Mineral data could not be loaded.') }
      refresh()
    })()
    fetchResourceRents(iso2).then(rents => {
      rentRows = rents.length ? [...rents].sort((a, b) => b.value - a.value).map(r => line(r.label.replace(' (% of GDP)', ''), `${r.value.toFixed(1)}%`, ` · ${r.year}`)).join('') : muted('No World Bank figures for this country.')
      refresh()
    }, () => { rentRows = muted('The World Bank could not be reached.'); refresh() })
  })
  map.on('mouseenter', 'resources-fill', () => { map.getCanvas().style.cursor = 'crosshair' })
  map.on('mouseleave', 'resources-fill', () => { map.getCanvas().style.cursor = '' })
}

/** Resources layer visibility */
export function useResourcesVisibility({ mapRef, layersReadyRef, mapReady }: MapHandle, { showResources }: Pick<MapViewProps, 'showResources'>) {
  // ── Resources layer visibility ───────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current
    if (!map || !layersReadyRef.current) return
    const vis = showResources ? 'visible' : 'none'
    if (map.getLayer('resources-fill'))    map.setLayoutProperty('resources-fill',    'visibility', vis)
    if (map.getLayer('resources-outline')) map.setLayoutProperty('resources-outline', 'visibility', vis)
  }, [showResources, mapReady])
}
