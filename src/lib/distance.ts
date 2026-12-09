export interface Point {
  lat: number
  lng: number
}

const EARTH_RADIUS_KM = 6371

/** Straight-line ("as the crow flies") distance between two points, in kilometres. */
export function distanceKm(a: Point, b: Point): number {
  const rad = (deg: number) => (deg * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/**
 * For a trip's stops in order: the distance to each stop from the previous stop that has a map
 * position (null for the first one and for stops without a position), plus the total.
 */
export function routeLegs(stops: { lat: number | null; lng: number | null }[]): { legs: (number | null)[]; totalKm: number } {
  let previous: Point | null = null
  let totalKm = 0
  const legs = stops.map((s) => {
    if (s.lat == null || s.lng == null) return null
    const here = { lat: s.lat, lng: s.lng }
    const leg = previous ? distanceKm(previous, here) : null
    previous = here
    if (leg != null) totalKm += leg
    return leg
  })
  return { legs, totalKm }
}

/** "850 m", "4.2 km", "212 km". */
export function formatKm(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`
  if (km < 10) return `${km.toFixed(1)} km`
  return `${Math.round(km).toLocaleString()} km`
}
