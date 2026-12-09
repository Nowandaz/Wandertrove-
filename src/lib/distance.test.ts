import { describe, expect, it } from 'vitest'
import { distanceKm, formatKm, routeLegs } from './distance'

const nairobi = { lat: -1.2864, lng: 36.8172 }
const mombasa = { lat: -4.0435, lng: 39.6682 }

describe('distanceKm', () => {
  it('measures a known distance', () => {
    // Nairobi to Mombasa is about 440 km in a straight line.
    expect(distanceKm(nairobi, mombasa)).toBeGreaterThan(430)
    expect(distanceKm(nairobi, mombasa)).toBeLessThan(450)
  })
  it('is zero for the same place and the same in both directions', () => {
    expect(distanceKm(nairobi, nairobi)).toBe(0)
    expect(distanceKm(nairobi, mombasa)).toBeCloseTo(distanceKm(mombasa, nairobi), 6)
  })
})

describe('routeLegs', () => {
  it('skips stops that are not on the map', () => {
    const { legs, totalKm } = routeLegs([nairobi, { lat: null, lng: null }, mombasa, nairobi])
    expect(legs[0]).toBeNull()
    expect(legs[1]).toBeNull()
    expect(legs[2]).toBeCloseTo(distanceKm(nairobi, mombasa), 6)
    expect(totalKm).toBeCloseTo(2 * distanceKm(nairobi, mombasa), 6)
  })
  it('handles no stops and a single stop', () => {
    expect(routeLegs([])).toEqual({ legs: [], totalKm: 0 })
    expect(routeLegs([nairobi])).toEqual({ legs: [null], totalKm: 0 })
  })
})

describe('formatKm', () => {
  it('picks a sensible unit', () => {
    expect(formatKm(0.85)).toBe('850 m')
    expect(formatKm(4.24)).toBe('4.2 km')
    expect(formatKm(212.4)).toBe('212 km')
  })
})
