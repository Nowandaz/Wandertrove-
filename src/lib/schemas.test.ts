import { describe, expect, it } from 'vitest'
import { loginSchema, MAX_STOPS, passwordSchema, profileSchema, signUpSchema, tripSchema } from './schemas'

const valid = { email: 'amy@example.com', username: 'amy_01', displayName: 'Amy', password: 'longenough' }

describe('signUpSchema', () => {
  it('accepts valid input', () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true)
  })
  it('rejects a short password', () => {
    expect(signUpSchema.safeParse({ ...valid, password: 'short' }).success).toBe(false)
  })
  it('rejects usernames the database would refuse', () => {
    for (const username of ['ab', 'has space', 'bad-char!', 'x'.repeat(31)]) {
      expect(signUpSchema.safeParse({ ...valid, username }).success).toBe(false)
    }
  })
  it('rejects a bad email', () => {
    expect(signUpSchema.safeParse({ ...valid, email: 'nope' }).success).toBe(false)
  })
})

describe('loginSchema', () => {
  it('requires both fields', () => {
    expect(loginSchema.safeParse({ email: '', password: '' }).success).toBe(false)
    expect(loginSchema.safeParse({ email: 'amy@example.com', password: 'x' }).success).toBe(true)
  })
})

describe('tripSchema', () => {
  const trip = {
    name: 'Laikipia loop',
    location: 'Nanyuki',
    startDate: '2027-01-10',
    endDate: '2027-01-12',
    notes: '',
    isPublic: false,
    stops: [{ name: 'Naivasha', type: 'food' as const, lat: null, lng: null }],
  }
  it('accepts a valid trip, with or without stops', () => {
    expect(tripSchema.safeParse(trip).success).toBe(true)
    expect(tripSchema.safeParse({ ...trip, stops: [] }).success).toBe(true)
  })
  it('rejects an end date before the start date', () => {
    const r = tripSchema.safeParse({ ...trip, endDate: '2027-01-09' })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0].path).toEqual(['endDate'])
  })
  it('allows a one-day trip', () => {
    expect(tripSchema.safeParse({ ...trip, endDate: trip.startDate }).success).toBe(true)
  })
  it('rejects blank names and unknown stop types', () => {
    expect(tripSchema.safeParse({ ...trip, name: '   ' }).success).toBe(false)
    expect(tripSchema.safeParse({ ...trip, stops: [{ name: 'x', type: 'nope', lat: null, lng: null }] }).success).toBe(false)
    expect(tripSchema.safeParse({ ...trip, stops: [{ name: ' ', type: 'food', lat: null, lng: null }] }).success).toBe(false)
  })
})

describe('tripSchema stop positions', () => {
  const base = { name: 'T', location: 'L', startDate: '2027-01-10', endDate: '2027-01-12', notes: '', isPublic: false }
  const stop = (lat: number | null, lng: number | null) => ({ ...base, stops: [{ name: 'Naivasha', type: 'food' as const, lat, lng }] })
  it('accepts a stop with a map position', () => {
    expect(tripSchema.safeParse(stop(-0.717, 36.431)).success).toBe(true)
  })
  it('rejects positions the database would refuse', () => {
    expect(tripSchema.safeParse(stop(91, 0)).success).toBe(false)
    expect(tripSchema.safeParse(stop(0, 181)).success).toBe(false)
    expect(tripSchema.safeParse(stop(1, null)).success).toBe(false)
    expect(tripSchema.safeParse(stop(null, 1)).success).toBe(false)
  })
  it('limits a trip to 50 stops', () => {
    const many = (n: number) => ({ ...base, stops: Array.from({ length: n }, (_, i) => ({ name: `Stop ${i}`, type: 'other' as const, lat: null, lng: null })) })
    expect(tripSchema.safeParse(many(MAX_STOPS)).success).toBe(true)
    expect(tripSchema.safeParse(many(MAX_STOPS + 1)).success).toBe(false)
  })
})

describe('profileSchema', () => {
  it('validates username and name', () => {
    expect(profileSchema.safeParse({ username: 'amy_01', displayName: 'Amy' }).success).toBe(true)
    expect(profileSchema.safeParse({ username: 'a', displayName: 'Amy' }).success).toBe(false)
    expect(profileSchema.safeParse({ username: 'amy', displayName: '  ' }).success).toBe(false)
  })
})

describe('passwordSchema', () => {
  it('needs 8+ characters that match', () => {
    expect(passwordSchema.safeParse({ password: 'longenough', confirm: 'longenough' }).success).toBe(true)
    expect(passwordSchema.safeParse({ password: 'short', confirm: 'short' }).success).toBe(false)
    expect(passwordSchema.safeParse({ password: 'longenough', confirm: 'different1' }).success).toBe(false)
  })
})
