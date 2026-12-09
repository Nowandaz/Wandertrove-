/** Escape characters that have a special meaning inside an ILIKE pattern. */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, '\\$&')
}

export const PAGE_SIZE = 10

export function pageRange(page: number, size = PAGE_SIZE): [number, number] {
  const from = (Math.max(1, page) - 1) * size
  return [from, from + size - 1]
}

export function totalPages(count: number, size = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(count / size))
}

/** Read a page number from a URL parameter; anything invalid becomes page 1. */
export function parsePage(value: string | null): number {
  const n = Number(value)
  return Number.isInteger(n) && n >= 1 ? n : 1
}

export const SORTS = ['newest', 'popular', 'soonest', 'latest'] as const
export type Sort = (typeof SORTS)[number]
export const SORT_LABELS: Record<Sort, string> = {
  newest: 'Recently posted',
  popular: 'Most liked',
  soonest: 'Starting soonest',
  latest: 'Starting latest',
}

/** Read a sort order from a URL parameter; anything unknown becomes the default. */
export function parseSort(value: string | null): Sort {
  return (SORTS as readonly string[]).includes(value ?? '') ? (value as Sort) : 'newest'
}
