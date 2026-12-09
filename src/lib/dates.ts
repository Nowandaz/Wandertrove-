/** Format a date-only string such as "2027-02-01" without any time-zone shifting. */
export function formatDate(iso: string, locale?: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatRange(start: string, end: string, locale?: string): string {
  return start === end ? formatDate(start, locale) : `${formatDate(start, locale)} - ${formatDate(end, locale)}`
}
