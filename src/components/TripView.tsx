import { lazy, Suspense, useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { formatDate } from '../lib/dates'
import { formatKm, routeLegs } from '../lib/distance'
import { STOP_TYPE_LABELS } from '../lib/schemas'
import type { TripDetail } from '../lib/trips'
import { Spinner } from './Spinner'
import type { MapStop } from './StopMap'

// Leaflet is only downloaded when a trip actually has stops to show on a map.
const StopMap = lazy(() => import('./StopMap'))

/** A short, safe label for a stop's link. Only http(s) links are ever shown. */
function linkLabel(url: string): string | null {
  try {
    const u = new URL(url)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.hostname.replace(/^www\./, '') : null
  } catch {
    return null
  }
}

interface Props {
  trip: TripDetail
  isOwner: boolean
  back: { to: string; label: string }
  /** Shown under the title, e.g. "Shared with you by link". */
  banner?: ReactNode
}

/** Everything about a trip that any viewer may see: details, stops, map and distances. */
export function TripView({ trip, isOwner, back, banner }: Props) {
  const mapStops = useMemo<MapStop[]>(
    () => trip.stop_points.flatMap((s, i) => (s.lat != null && s.lng != null ? [{ number: i + 1, name: s.name, lat: s.lat, lng: s.lng }] : [])),
    [trip],
  )
  const { legs, totalKm } = useMemo(() => routeLegs(trip.stop_points), [trip])
  const unmapped = trip.stop_points.length - mapStops.length

  return (
    <>
      <Link to={back.to} className="link text-sm">
        &larr; {back.label}
      </Link>
      <div className="mt-2 flex items-start justify-between gap-2">
        <h1 className="min-w-0 text-2xl font-bold break-words">{trip.name}</h1>
        {trip.is_public && <span className="badge-public mt-1.5">Public</span>}
      </div>
      {!isOwner && trip.profiles && (
        <p className="text-sm text-stone-600">
          by{' '}
          <Link to={`/u/${trip.profiles.username}`} className="link">
            @{trip.profiles.username}
          </Link>
        </p>
      )}
      {banner}
      <dl className="mt-4 space-y-1">
        <div className="flex gap-2"><dt className="font-medium">Location:</dt><dd className="min-w-0 break-words">{trip.locations?.name}</dd></div>
        <div className="flex gap-2"><dt className="font-medium">Start:</dt><dd>{formatDate(trip.start_date)}</dd></div>
        <div className="flex gap-2"><dt className="font-medium">End:</dt><dd>{formatDate(trip.end_date)}</dd></div>
      </dl>
      {trip.notes && <p className="mt-4 break-words whitespace-pre-wrap">{trip.notes}</p>}

      <h2 className="mt-6 mb-2 text-lg font-semibold">Stop points</h2>
      {trip.stop_points.length === 0 ? (
        <p className="text-stone-600">No stop points.</p>
      ) : (
        <ol className="space-y-2">
          {trip.stop_points.map((s, i) => {
            const label = s.url ? linkLabel(s.url) : null
            return (
              <li key={s.id} className="card p-3 break-words">
                <span className="font-medium">
                  {i + 1}. <span data-stop-name>{s.name}</span>
                </span>{' '}
                <span className="text-sm text-stone-600">({STOP_TYPE_LABELS[s.type] ?? s.type})</span>
                {(s.stop_date || legs[i] != null) && (
                  <p className="text-sm text-stone-600">
                    {[s.stop_date && formatDate(s.stop_date), legs[i] != null && `${formatKm(legs[i]!)} from the last pinned stop`].filter(Boolean).join(' · ')}
                  </p>
                )}
                {s.notes && <p className="mt-1 text-sm whitespace-pre-wrap">{s.notes}</p>}
                {s.url && label && (
                  <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="link mt-1 inline-block text-sm">
                    {label}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                )}
              </li>
            )
          })}
        </ol>
      )}

      {mapStops.length > 0 && (
        <section aria-labelledby="map-h" className="mt-6">
          <h2 id="map-h" className="mb-2 text-lg font-semibold">
            Map
          </h2>
          <Suspense fallback={<Spinner />}>
            <StopMap stops={mapStops} />
          </Suspense>
          {mapStops.length > 1 && (
            <p className="mt-2 text-sm text-stone-600">
              About <strong>{formatKm(totalKm)}</strong> in total, measured in straight lines between pinned stops. Roads will be longer.
            </p>
          )}
          {unmapped > 0 && (
            <p className="mt-2 text-sm text-stone-600">
              {unmapped === 1 ? '1 stop is' : `${unmapped} stops are`} not on the map yet.
              {isOwner && ' Edit the trip to add them.'}
            </p>
          )}
        </section>
      )}
      {mapStops.length === 0 && trip.stop_points.length > 0 && isOwner && (
        <p className="mt-3 text-sm text-stone-600">Want a map and distances here? Edit the trip and put its stops on the map.</p>
      )}
    </>
  )
}
