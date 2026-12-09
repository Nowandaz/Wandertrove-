interface Props {
  page: number
  pages: number
  onPage: (page: number) => void
}

/** Previous / Next buttons. Shows nothing when there is only one page. */
export function Pager({ page, pages, onPage }: Props) {
  if (pages <= 1) return null
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-2">
      <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="btn btn-sm btn-secondary">
        Previous
      </button>
      <span aria-live="polite" className="text-sm">
        Page {page} of {pages}
      </span>
      <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className="btn btn-sm btn-secondary">
        Next
      </button>
    </nav>
  )
}
