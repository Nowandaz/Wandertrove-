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

describe('todayIso and isIsoDate', () => {
  it('formats the local date', async () => {
    const { todayIso } = await import('./dates')
    expect(todayIso(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05')
  })
  it('accepts only real dates', async () => {
    const { isIsoDate } = await import('./dates')
    expect(isIsoDate('2027-02-28')).toBe(true)
    for (const bad of ['2027-02-30', '2027-13-01', '27-01-01', 'tomorrow', '', null]) expect(isIsoDate(bad)).toBe(false)
  })
})
