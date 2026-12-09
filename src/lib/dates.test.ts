import { describe, expect, it } from 'vitest'
import { formatDate, formatRange } from './dates'

describe('formatDate', () => {
  it('keeps the calendar day, whatever the time zone', () => {
    expect(formatDate('2027-02-01', 'en-GB')).toBe('1 Feb 2027')
    expect(formatDate('2027-12-31', 'en-GB')).toBe('31 Dec 2027')
  })
})

describe('formatRange', () => {
  it('shows one date for a one-day trip', () => {
    expect(formatRange('2027-02-01', '2027-02-01', 'en-GB')).toBe('1 Feb 2027')
  })
  it('shows both dates otherwise', () => {
    expect(formatRange('2027-02-01', '2027-02-05', 'en-GB')).toBe('1 Feb 2027 - 5 Feb 2027')
  })
})
