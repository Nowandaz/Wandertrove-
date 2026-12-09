import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { Spinner } from '../components/Spinner'
import { formatRange } from '../lib/dates'
import { listMyTrips } from '../lib/trips'

export function TripsPage() {
  const { user } = useAuth()
  const { data: trips, isPending, error } = useQuery({
    queryKey: ['trips', user?.id],
    queryFn: () => listMyTrips(user!.id),
    enabled: !!user,
  })

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">My trips</h1>
        <Link to="/trips/new" className="rounded bg-amber-800 px-3 py-2 text-white hover:bg-amber-900">
          Add trip
        </Link>
      </div>

      {isPending && <Spinner />}
      {error && (
        <p role="alert" className="text-red-700">
          Could not load your trips: {error.message}
        </p>
      )}
      {trips?.length === 0 && (
        <p className="rounded border border-dashed border-stone-400 p-6 text-center text-stone-600">
          No trips yet. Plan your first one with &ldquo;Add trip&rdquo;.
        </p>
      )}
      <ul className="space-y-3">
        {trips?.map((t) => (
          <li key={t.id}>
            <Link to={`/trips/${t.id}`} className="block rounded border border-stone-300 bg-white p-4 hover:border-amber-700">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold">{t.name}</h2>
                {t.is_public && <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-800">Public</span>}
              </div>
              <p className="text-sm text-stone-600">
                {t.locations?.name} &middot; {formatRange(t.start_date, t.end_date)}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
