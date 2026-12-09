import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { Spinner } from '../components/Spinner'
import { formatRange } from '../lib/dates'
import { parsePage, totalPages } from '../lib/search'
import { listPublicTrips } from '../lib/trips'

export function ExplorePage() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const page = parsePage(params.get('page'))
  const [text, setText] = useState(query)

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

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Explore trips</h1>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          go({ q: text.trim(), page: 1 })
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
          className="w-full rounded border border-stone-300 bg-white px-3 py-2 focus:border-amber-700 focus:outline-none"
        />
        <button className="rounded bg-amber-800 px-4 py-2 text-white hover:bg-amber-900">Search</button>
      </form>

      {isPending && <Spinner />}
      {error && (
        <p role="alert" className="text-red-700">
          Could not load trips: {error.message}
        </p>
      )}
      {data && data.trips.length === 0 && (
        <p className="rounded border border-dashed border-stone-400 p-6 text-center text-stone-600">
          {query ? `No public trips found for "${query}".` : 'No public trips yet. Be the first: make one of your trips public.'}
        </p>
      )}

      <ul className={`space-y-3 ${isPlaceholderData ? 'opacity-60' : ''}`}>
        {data?.trips.map((t) => (
          <li key={t.id}>
            <Link to={`/trips/${t.id}`} className="flex items-center gap-3 rounded border border-stone-300 bg-white p-4 hover:border-amber-700">
              <Avatar name={t.profiles?.display_name ?? '?'} url={t.profiles?.avatar_url} />
              <div>
                <h2 className="font-semibold">{t.name}</h2>
                <p className="text-sm text-stone-600">
                  {t.locations?.name} &middot; {formatRange(t.start_date, t.end_date)}
                </p>
                <p className="text-sm text-stone-500">by @{t.profiles?.username}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      {data && pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between">
          <button disabled={page <= 1} onClick={() => go({ page: page - 1 })} className="rounded border border-stone-400 px-3 py-1 disabled:opacity-40">
            Previous
          </button>
          <span className="text-sm">
            Page {page} of {pages}
          </span>
          <button disabled={page >= pages} onClick={() => go({ page: page + 1 })} className="rounded border border-stone-400 px-3 py-1 disabled:opacity-40">
            Next
          </button>
        </nav>
      )}
    </div>
  )
}
