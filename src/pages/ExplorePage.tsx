import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { Spinner } from '../components/Spinner'
import { formatRange } from '../lib/dates'
import { parsePage, totalPages } from '../lib/search'
import { listPublicTrips } from '../lib/trips'
import { usePageTitle } from '../lib/usePageTitle'

export function ExplorePage() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const page = parsePage(params.get('page'))
  usePageTitle(query ? `Trips in "${query}"` : 'Explore trips')

  const { data, isPending, isPlaceholderData, error } = useQuery({
    queryKey: ['explore', query, page],
    queryFn: () => listPublicTrips({ query, page }),
    placeholderData: (previous) => previous,
  })

  function go(next: { q?: string; page?: number }) {
    const p = new URLSearchParams()
    const q = next.q ?? query
    if (q) p.set('q', q)
    if ((next.page ?? 1) > 1) p.set('page', String(next.page))
    setParams(p)
  }

  const pages = data ? totalPages(data.count) : 1
  // Someone followed a link to a page that no longer exists (trips were removed or made private).
  // Judged by the page number, not the reported total, which is not reliable when the search matches nothing.
  const pastTheEnd = !!data && data.trips.length === 0 && page > 1

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Explore trips</h1>
      <SearchForm query={query} onSearch={(q) => go({ q, page: 1 })} />

      {isPending && <Spinner />}
      {error && (
        <p role="alert" className="text-red-700">
          Could not load trips: {error.message}
        </p>
      )}
      {data && data.trips.length === 0 && !pastTheEnd && (
        <p className="empty">
          {query ? `No public trips found for "${query}".` : 'No public trips yet. Be the first: make one of your trips public.'}
        </p>
      )}
      {pastTheEnd && (
        <p className="empty">
          There is no page {page}.{' '}
          <button type="button" onClick={() => go({ page: pages })} className="link cursor-pointer">
            Go to the last page
          </button>
        </p>
      )}

      <ul aria-busy={isPlaceholderData} className={`space-y-3 ${isPlaceholderData ? 'opacity-60' : ''}`}>
        {data?.trips.map((t) => (
          <li key={t.id}>
            <Link to={`/trips/${t.id}`} className="card flex items-center gap-3 p-4 hover:border-amber-700">
              <Avatar name={t.profiles?.display_name ?? '?'} url={t.profiles?.avatar_url} />
              <div className="min-w-0">
                <h2 className="font-semibold break-words">{t.name}</h2>
                <p className="text-sm break-words text-stone-600">
                  {t.locations?.name} &middot; {formatRange(t.start_date, t.end_date)}
                </p>
                <p className="text-sm text-stone-600">by @{t.profiles?.username}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      {data && pages > 1 && !pastTheEnd && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-2">
          <button type="button" disabled={page <= 1} onClick={() => go({ page: page - 1 })} className="btn btn-sm btn-secondary">
            Previous
          </button>
          <span aria-live="polite" className="text-sm">
            Page {page} of {pages}
          </span>
          <button type="button" disabled={page >= pages} onClick={() => go({ page: page + 1 })} className="btn btn-sm btn-secondary">
            Next
          </button>
        </nav>
      )}
    </div>
  )
}

function SearchForm({ query, onSearch }: { query: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState(query)
  // When the search in the address bar changes (Back button, a shared link), show it in the box.
  const [shown, setShown] = useState(query)
  if (shown !== query) {
    setShown(query)
    setText(query)
  }
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        onSearch(text.trim())
      }}
      className="mb-4 flex gap-2"
    >
      <label htmlFor="q" className="sr-only">
        Search by location
      </label>
      <input
        id="q"
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Search by location, e.g. Nanyuki"
        className="input mt-0 min-w-0"
      />
      <button className="btn btn-primary">Search</button>
    </form>
  )
}
