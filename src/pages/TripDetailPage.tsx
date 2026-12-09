import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { Spinner } from '../components/Spinner'
import { formatDate } from '../lib/dates'
import { deleteTrip, getTrip, setTripPublic } from '../lib/trips'
import { NotFoundPage } from './NotFoundPage'

export function TripDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toggling, setToggling] = useState(false)
  const { data: trip, isPending, error: loadError } = useQuery({ queryKey: ['trip', id], queryFn: () => getTrip(id) })

  if (isPending) return <Spinner />
  if (loadError) return <p role="alert" className="text-red-700">Could not load the trip: {loadError.message}</p>
  if (!trip) return <NotFoundPage />

  const isOwner = trip.user_id === user?.id

  async function onTogglePublic(next: boolean) {
    setToggling(true)
    setError(null)
    try {
      await setTripPublic(id, next)
      await queryClient.invalidateQueries({ queryKey: ['trip', id] })
      await queryClient.invalidateQueries({ queryKey: ['trips'] })
      await queryClient.invalidateQueries({ queryKey: ['explore'] })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change visibility')
    } finally {
      setToggling(false)
    }
  }

  async function onDelete() {
    setDeleting(true)
    setError(null)
    try {
      await deleteTrip(id)
      queryClient.removeQueries({ queryKey: ['trip', id] })
      await queryClient.invalidateQueries({ queryKey: ['trips'] })
      navigate('/trips', { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete the trip')
      setDeleting(false)
    }
  }

  return (
    <div>
      <Link to={isOwner ? '/trips' : '/explore'} className="text-sm text-amber-800 underline">
        &larr; {isOwner ? 'My trips' : 'Explore'}
      </Link>
      <div className="mt-2 flex items-start justify-between gap-2">
        <h1 className="text-2xl font-bold">{trip.name}</h1>
        {trip.is_public && <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-800">Public</span>}
      </div>
      {!isOwner && trip.profiles && <p className="text-sm text-stone-600">by @{trip.profiles.username}</p>}
      <dl className="mt-4 space-y-1">
        <div className="flex gap-2"><dt className="font-medium">Location:</dt><dd>{trip.locations?.name}</dd></div>
        <div className="flex gap-2"><dt className="font-medium">Start:</dt><dd>{formatDate(trip.start_date)}</dd></div>
        <div className="flex gap-2"><dt className="font-medium">End:</dt><dd>{formatDate(trip.end_date)}</dd></div>
      </dl>
      {trip.notes && <p className="mt-4 whitespace-pre-wrap">{trip.notes}</p>}

      <h2 className="mt-6 mb-2 text-lg font-semibold">Stop points</h2>
      {trip.stop_points.length === 0 ? (
        <p className="text-stone-600">No stop points.</p>
      ) : (
        <ol className="space-y-2">
          {trip.stop_points.map((s, i) => (
            <li key={s.id} className="rounded border border-stone-300 bg-white p-3">
              <span className="font-medium">{i + 1}. {s.name}</span>{' '}
              <span className="text-sm text-stone-600">({s.type})</span>
            </li>
          ))}
        </ol>
      )}

      {isOwner && (
        <label className="mt-6 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={trip.is_public} disabled={toggling} onChange={(e) => onTogglePublic(e.target.checked)} />
          Public (visible to everyone on Explore)
        </label>
      )}

      {isOwner && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link to={`/trips/${id}/edit`} className="rounded bg-amber-800 px-3 py-2 text-white hover:bg-amber-900">
            Edit
          </Link>
          {!confirming ? (
            <button type="button" onClick={() => setConfirming(true)} className="rounded border border-red-400 px-3 py-2 text-red-700">
              Delete
            </button>
          ) : (
            <>
              <span className="text-sm">Delete this trip and its stops for good?</span>
              <button type="button" disabled={deleting} onClick={onDelete} className="rounded bg-red-700 px-3 py-2 text-white disabled:opacity-60">
                {deleting ? 'Deleting...' : 'Yes, delete'}
              </button>
              <button type="button" disabled={deleting} onClick={() => setConfirming(false)} className="rounded border border-stone-400 px-3 py-2">
                Cancel
              </button>
            </>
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
