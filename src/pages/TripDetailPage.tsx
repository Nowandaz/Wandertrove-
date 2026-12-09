import { useQuery, useQueryClient } from '@tanstack/react-query'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { Spinner } from '../components/Spinner'
import type { MapStop } from '../components/StopMap'
import { formatDate } from '../lib/dates'
import { STOP_TYPE_LABELS } from '../lib/schemas'
import { deleteTrip, getTrip, setTripPublic } from '../lib/trips'
import { usePageTitle } from '../lib/usePageTitle'
import { NotFoundPage } from './NotFoundPage'

// Leaflet is only downloaded when a trip actually has stops to show on a map.
const StopMap = lazy(() => import('../components/StopMap'))

export function TripDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // While a change to "Public" is being saved, this holds the new value so the box responds at once.
  const [pendingPublic, setPendingPublic] = useState<boolean | null>(null)
  const toggling = pendingPublic !== null
  const cancelButton = useRef<HTMLButtonElement>(null)
  const deleteButton = useRef<HTMLButtonElement>(null)
  const { data: trip, isPending, error: loadError } = useQuery({ queryKey: ['trip', id], queryFn: () => getTrip(id) })

  usePageTitle(trip ? trip.name : isPending ? 'Trip' : 'Page not found')

  const mapStops = useMemo<MapStop[]>(
    () => (trip?.stop_points ?? []).flatMap((s, i) => (s.lat != null && s.lng != null ? [{ number: i + 1, name: s.name, lat: s.lat, lng: s.lng }] : [])),
    [trip],
  )

  // Move keyboard focus into the "are you sure?" step when it opens (onto the safe choice).
  useEffect(() => {
    if (confirming) cancelButton.current?.focus()
  }, [confirming])

  if (isPending) return <Spinner />
  if (loadError) return <p role="alert" className="text-red-700">Could not load the trip: {loadError.message}</p>
  if (!trip) return <NotFoundPage />

  const isOwner = trip.user_id === user?.id
  const unmapped = trip.stop_points.length - mapStops.length

  async function onTogglePublic(next: boolean) {
    setPendingPublic(next)
    setError(null)
    try {
      await setTripPublic(id, next)
      await queryClient.invalidateQueries({ queryKey: ['trip', id] })
      await queryClient.invalidateQueries({ queryKey: ['trips'] })
      await queryClient.invalidateQueries({ queryKey: ['explore'] })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change visibility')
    } finally {
      setPendingPublic(null)
    }
  }

  async function onDelete() {
    setDeleting(true)
    setError(null)
    try {
      await deleteTrip(id)
      queryClient.removeQueries({ queryKey: ['trip', id] })
      await queryClient.invalidateQueries({ queryKey: ['trips'] })
      await queryClient.invalidateQueries({ queryKey: ['explore'] })
      navigate('/trips', { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete the trip')
      setDeleting(false)
    }
  }

  function onCancelDelete() {
    setConfirming(false)
    // The Delete button is drawn again on the next frame; hand focus back to it.
    requestAnimationFrame(() => deleteButton.current?.focus())
  }

  return (
    <div>
      <Link to={isOwner ? '/trips' : '/explore'} className="link text-sm">
        &larr; {isOwner ? 'My trips' : 'Explore'}
      </Link>
      <div className="mt-2 flex items-start justify-between gap-2">
        <h1 className="min-w-0 text-2xl font-bold break-words">{trip.name}</h1>
        {trip.is_public && <span className="badge-public mt-1.5">Public</span>}
      </div>
      {!isOwner && trip.profiles && <p className="text-sm text-stone-600">by @{trip.profiles.username}</p>}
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
          {trip.stop_points.map((s, i) => (
            <li key={s.id} className="card p-3 break-words">
              <span className="font-medium">{i + 1}. {s.name}</span>{' '}
              <span className="text-sm text-stone-600">({STOP_TYPE_LABELS[s.type] ?? s.type})</span>
            </li>
          ))}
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
          {unmapped > 0 && (
            <p className="mt-2 text-sm text-stone-600">
              {unmapped === 1 ? '1 stop is' : `${unmapped} stops are`} not on the map yet.
              {isOwner && ' Edit the trip and use "Find on map" to add them.'}
            </p>
          )}
        </section>
      )}
      {mapStops.length === 0 && trip.stop_points.length > 0 && isOwner && (
        <p className="mt-3 text-sm text-stone-600">Want a map here? Edit the trip and use &ldquo;Find on map&rdquo; on its stops.</p>
      )}

      {isOwner && (
        <label className="mt-6 flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-4" checked={pendingPublic ?? trip.is_public} disabled={toggling} onChange={(e) => onTogglePublic(e.target.checked)} />
          Public (visible to everyone on Explore)
        </label>
      )}

      {isOwner && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link to={`/trips/${id}/edit`} className="btn btn-primary">
            Edit
          </Link>
          {!confirming ? (
            <button ref={deleteButton} type="button" onClick={() => setConfirming(true)} className="btn btn-danger">
              Delete
            </button>
          ) : (
            <div role="group" aria-labelledby="confirm-delete" className="flex flex-wrap items-center gap-3">
              <span id="confirm-delete" className="text-sm">
                Delete this trip and its stops for good?
              </span>
              <button type="button" disabled={deleting} onClick={onDelete} className="btn bg-red-700 text-white hover:bg-red-800">
                {deleting ? 'Deleting...' : 'Yes, delete'}
              </button>
              <button ref={cancelButton} type="button" disabled={deleting} onClick={onCancelDelete} className="btn btn-secondary">
                Cancel
              </button>
            </div>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
