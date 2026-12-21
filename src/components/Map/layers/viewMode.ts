import { useEffect } from 'react'
import { CANVAS_FILTERS, VISION_OVERLAYS } from '../viewModes'
import type { MapHandle, MapViewProps } from '../types'

/** Vision mode → CSS filter on canvas + restrained color treatment + 3D city */
export function useViewMode({ mapRef, containerRef, layersReadyRef, mapReady }: MapHandle, { viewMode }: Pick<MapViewProps, 'viewMode'>) {
  // ── Vision mode → CSS filter on canvas + multi-layer overlays + 3D city ───
  useEffect(() => {
    const map = mapRef.current
    if (!map || !layersReadyRef.current) return
    const canvas = map.getCanvas()
    if (canvas) canvas.style.filter = CANVAS_FILTERS[viewMode] || ''

    const container = containerRef.current
    if (container) {
      // Clean up previous overlays
      container.querySelectorAll('.sv-vision-overlay').forEach(el => el.remove())

      const cfg = VISION_OVERLAYS[viewMode]
      if (cfg) {
        // Stack multiple overlay layers for realistic composite
        for (const layer of cfg.layers) {
          const el = document.createElement('div')
          el.className = 'sv-vision-overlay'
          el.style.cssText = `position:absolute;inset:0;pointer-events:none;z-index:5;transition:opacity .3s;`
          if (layer.background) el.style.background = layer.background
          if (layer.boxShadow)  el.style.boxShadow = layer.boxShadow
          if (layer.mixBlendMode) el.style.mixBlendMode = layer.mixBlendMode
          el.style.opacity = String(layer.opacity ?? 1)
          container.appendChild(el)
        }

      }
    }

    // 3D city view: tilt + show building extrusions
    if (viewMode === 'city3d') {
      map.easeTo({ pitch: 55, duration: 800 })
      if (map.getLayer('3d-buildings')) {
        map.setLayoutProperty('3d-buildings', 'visibility', 'visible')
      }
    } else {
      map.easeTo({ pitch: 0, duration: 600 })
      if (map.getLayer('3d-buildings')) {
        map.setLayoutProperty('3d-buildings', 'visibility', 'none')
      }
    }

    return () => {
      if (container) container.querySelectorAll('.sv-vision-overlay').forEach(el => el.remove())
    }
  }, [viewMode, mapReady])
}
