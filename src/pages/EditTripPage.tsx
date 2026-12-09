import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { Spinner } from '../components/Spinner'
import { TripForm } from '../components/TripForm'
import type { TripFormValues } from '../lib/schemas'
import { getTrip, TripChangedError, tripToFormValues, updateTrip } from '../lib/trips'
import { usePageTitle } from '../lib/usePageTitle'
import { NotFoundPage } from './NotFoundPage'

export function EditTripPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const [changedElsewhere, setChangedElsewhere] = useState(false)
  // A separate, always-fresh copy for editing. It is fetched once and never refreshed behind the
  // person's back, so what they are typing is not replaced; a stale copy is caught when saving.
  const {
    data: trip,
    isPending,
    error: loadError,
    refetch,
    dataUpdatedAt,
  } = useQuery({
    queryKey: ['edit-trip', id],
    queryFn: () => getTrip(id),
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  usePageTitle(trip ? `Edit ${trip.name}` : 'Edit trip')

  if (isPending) return <Spinner />
  if (loadError) return <p role="alert" className="text-red-700">Could not load the trip: {loadError.message}</p>
  // Not found, or not visible to this user. A trip someone else made is treated the same as a missing one.
  if (!trip || trip.user_id !== user?.id) return <NotFoundPage />

  const loadedVersion = trip.updated_at

  async function onSubmit(values: TripFormValues) {
    setError(null)
    setChangedElsewhere(false)
    try {
      await updateTrip(id, values, loadedVersion)
      await queryClient.invalidateQueries({ queryKey: ['trips'] })
      await queryClient.invalidateQueries({ queryKey: ['trip', id] })
      await queryClient.invalidateQueries({ queryKey: ['explore'] })
      navigate(`/trips/${id}`, { replace: true })
    } catch (e) {
      if (e instanceof TripChangedError) setChangedElsewhere(true)
      else setError(e instanceof Error ? e.message : 'Could not save the changes')
    }
  }

  async function loadLatest() {
    setChangedElsewhere(false)
    await refetch()
  }

  return (
    <div>
      <Link to={`/trips/${id}`} className="link text-sm">
        &larr; Back to trip
      </Link>
      <h1 className="mt-2 mb-4 text-2xl font-bold">Edit trip</h1>
      {/* The key starts the form afresh when the latest version is loaded. */}
      <TripForm
        key={dataUpdatedAt}
        initialValues={tripToFormValues(trip)}
        submitLabel="Save changes"
        onSubmit={onSubmit}
        serverError={
          changedElsewhere ? (
            <div className="rounded border border-red-300 bg-red-50 p-3">
              <p className="font-medium">This trip was changed somewhere else after you opened it, so your changes were not saved.</p>
              <p className="mt-1">Loading the latest version replaces what is in this form. Copy anything you want to keep first.</p>
              <button type="button" onClick={loadLatest} className="btn btn-sm btn-secondary mt-2">
                Load the latest version
              </button>
            </div>
          ) : (
            error
          )
        }
      />
    </div>
  )
}
