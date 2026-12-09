import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { Comments } from '../components/Comments'
import { CopyTripButton } from '../components/CopyTripButton'
import { LikeButton } from '../components/LikeButton'
import { SendTripButton } from '../components/SendTripButton'
import { ShareButton } from '../components/ShareButton'
import { ShareLink } from '../components/ShareLink'
import { Spinner } from '../components/Spinner'
import { TripView } from '../components/TripView'
import { getLikes } from '../lib/social'
import { deleteTrip, getTrip, setTripPublic } from '../lib/trips'
import { usePageTitle } from '../lib/usePageTitle'
import { NotFoundPage } from './NotFoundPage'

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

  const likes = useQuery({ queryKey: ['likes', id, user?.id ?? null], queryFn: () => getLikes(id, user?.id), enabled: !!trip?.is_public })

  usePageTitle(trip ? trip.name : isPending ? 'Trip' : 'Page not found')

  // Move keyboard focus into the "are you sure?" step when it opens (onto the safe choice).
  useEffect(() => {
    if (confirming) cancelButton.current?.focus()
  }, [confirming])

  if (isPending) return <Spinner />
  if (loadError) return <p role="alert" className="text-red-700">Could not load the trip: {loadError.message}</p>
  if (!trip) return <NotFoundPage />

  const isOwner = trip.user_id === user?.id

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
      <TripView trip={trip} isOwner={isOwner} back={isOwner ? { to: '/trips', label: 'My trips' } : { to: '/explore', label: 'Explore' }} />

      {/* Like, share and send. Liking and link-sharing only make sense once a trip is posted. */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {trip.is_public && <LikeButton tripId={id} liked={likes.data?.liked ?? false} count={likes.data?.count ?? 0} />}
        {trip.is_public && <ShareButton path={`/trips/${id}`} title={trip.name} />}
        {(trip.is_public || isOwner) && <SendTripButton tripId={id} isPrivate={!trip.is_public} />}
      </div>

      {!isOwner && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <CopyTripButton tripId={id} label="Save a copy to my trips" />
        </div>
      )}

      {isOwner && (
        <>
          <label className="mt-6 flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" className="size-4" checked={pendingPublic ?? trip.is_public} disabled={toggling} onChange={(e) => onTogglePublic(e.target.checked)} />
            Public (posted on Explore, where everyone can see, like and comment)
          </label>
          <ShareLink tripId={id} />

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link to={`/trips/${id}/edit`} className="btn btn-primary">
              Edit
            </Link>
            <CopyTripButton tripId={id} label="Duplicate" />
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
        </>
      )}
      {error && (
        <p role="alert" className="mt-3 text-red-700">
          {error}
        </p>
      )}
      {trip.is_public && <Comments tripId={id} tripOwnerId={trip.user_id} />}
    </div>
  )
}
