import { describe, expect, it } from 'vitest'
import { escapeLike, pageRange, parsePage, totalPages } from './search'

describe('escapeLike', () => {
  it('escapes wildcards so users cannot search with them', () => {
    expect(escapeLike('100%_sure')).toBe('100\\%\\_sure')
    expect(escapeLike('a\\b')).toBe('a\\\\b')
  })
  it('leaves normal text alone', () => {
    expect(escapeLike('Nanyuki')).toBe('Nanyuki')
  })
})

describe('paging', () => {
  it('computes inclusive ranges', () => {
    expect(pageRange(1)).toEqual([0, 9])
    expect(pageRange(3)).toEqual([20, 29])
    expect(pageRange(0)).toEqual([0, 9])
  })
  it('counts pages, at least one', () => {
    expect(totalPages(0)).toBe(1)
    expect(totalPages(10)).toBe(1)
    expect(totalPages(11)).toBe(2)
  })
  it('parses page params safely', () => {
    expect(parsePage(null)).toBe(1)
    expect(parsePage('abc')).toBe(1)
    expect(parsePage('-2')).toBe(1)
    expect(parsePage('1.5')).toBe(1)
    expect(parsePage('4')).toBe(4)
  })
})

describe('parseSort', () => {
  it('accepts known sort orders and falls back to newest', async () => {
    const { parseSort } = await import('./search')
    expect(parseSort('soonest')).toBe('soonest')
    expect(parseSort('latest')).toBe('latest')
    expect(parseSort('drop table')).toBe('newest')
    expect(parseSort(null)).toBe('newest')
  })
})
