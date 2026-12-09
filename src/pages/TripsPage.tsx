import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { Spinner } from '../components/Spinner'
import { formatRange } from '../lib/dates'
import { listMyTrips } from '../lib/trips'
import { usePageTitle } from '../lib/usePageTitle'

export function TripsPage() {
  const { user } = useAuth()
  usePageTitle('My trips')
  const { data: trips, isPending, error } = useQuery({
    queryKey: ['trips', user?.id],
    queryFn: () => listMyTrips(user!.id),
    enabled: !!user,
  })

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">My trips</h1>
        <Link to="/trips/new" className="btn btn-primary">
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
        <p className="empty">
          No trips yet. Plan your first one with &ldquo;Add trip&rdquo;.
        </p>
      )}
      <ul className="space-y-3">
        {trips?.map((t) => (
          <li key={t.id}>
            <Link to={`/trips/${t.id}`} className="card block p-4 hover:border-amber-700">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold break-words">{t.name}</h2>
                {t.is_public && <span className="badge-public">Public</span>}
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
