import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'
import type { MapPoint } from '../lib/route'

/**
 * A map of a trip's route: start (S), numbered stops and end (E), joined by a line in travel order. Tiles come from OpenStreetMap.
 * This file pulls in Leaflet, so pages load it lazily (see TripDetailPage).
 */
export default function StopMap({ stops, label = 'Map of the stops' }: { stops: MapPoint[]; label?: string }) {
  const container = useRef<HTMLDivElement>(null)
  // The map is only re-drawn when a pin or its name actually changes, not every time the page around it re-draws.
  const signature = JSON.stringify(stops)

  useEffect(() => {
    const stops: MapPoint[] = JSON.parse(signature)
    if (!container.current || stops.length === 0) return
    // Scroll-wheel zoom is off so the map does not hijack scrolling down the page.
    const map = L.map(container.current, { scrollWheelZoom: false })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map)

    const points = stops.map((s) => L.latLng(s.lat, s.lng))
    stops.forEach((s, i) => {
      // Place names are typed by users: put them in as text, never as HTML.
      const popup = document.createElement('span')
      popup.textContent = s.label
      L.marker(points[i], {
        title: s.label,
        alt: s.label,
        icon: L.divIcon({ className: `stop-pin pin-${s.kind}`, html: s.pin, iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -14] }),
      })
        .bindPopup(popup)
        .addTo(map)
    })
    if (points.length > 1) L.polyline(points, { color: '#92400e', weight: 3, opacity: 0.7, dashArray: '6 6' }).addTo(map)

    if (points.length === 1) map.setView(points[0], 12)
    else map.fitBounds(L.latLngBounds(points), { padding: [32, 32], maxZoom: 14 })

    return () => {
      map.remove()
    }
  }, [signature])

  return <div ref={container} role="region" aria-label={label} className="card z-0 h-64 w-full sm:h-80" />
}
