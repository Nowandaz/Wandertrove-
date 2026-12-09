import { describe, expect, it } from 'vitest'
import { formatDate, formatRange, timeAgo } from './dates'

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

describe('timeAgo', () => {
  const now = new Date('2027-03-10T12:00:00Z')
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString()
  const MIN = 60_000
  it('uses short words for recent moments', () => {
    expect(timeAgo(ago(20_000), now)).toBe('just now')
    expect(timeAgo(ago(5 * MIN), now)).toBe('5 min ago')
    expect(timeAgo(ago(3 * 60 * MIN), now)).toBe('3 h ago')
    expect(timeAgo(ago(2 * 24 * 60 * MIN), now)).toBe('2 d ago')
  })
  it('shows the date once it is a week old', () => {
    expect(timeAgo('2027-02-01T12:00:00Z', now, 'en-GB')).toBe('1 Feb 2027')
  })
  it('treats a clock that is slightly ahead as "just now", and bad input as nothing', () => {
    expect(timeAgo(ago(-30_000), now)).toBe('just now')
    expect(timeAgo('not a date', now)).toBe('')
  })
})
