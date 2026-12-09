import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { Spinner } from '../components/Spinner'
import { TripForm } from '../components/TripForm'
import type { TripFormValues } from '../lib/schemas'
import { getTrip, tripToFormValues, updateTrip } from '../lib/trips'
import { usePageTitle } from '../lib/usePageTitle'
import { NotFoundPage } from './NotFoundPage'

export function EditTripPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const { data: trip, isPending, error: loadError } = useQuery({ queryKey: ['trip', id], queryFn: () => getTrip(id) })

  usePageTitle(trip ? `Edit ${trip.name}` : 'Edit trip')

  if (isPending) return <Spinner />
  if (loadError) return <p role="alert" className="text-red-700">Could not load the trip: {loadError.message}</p>
  // Not found, or not visible to this user. A trip someone else made is treated the same as a missing one.
  if (!trip || trip.user_id !== user?.id) return <NotFoundPage />

  async function onSubmit(values: TripFormValues) {
    setError(null)
    try {
      await updateTrip(id, values)
      await queryClient.invalidateQueries({ queryKey: ['trips'] })
      await queryClient.invalidateQueries({ queryKey: ['trip', id] })
      await queryClient.invalidateQueries({ queryKey: ['explore'] })
      navigate(`/trips/${id}`, { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the changes')
    }
  }

  return (
    <div>
      <Link to={`/trips/${id}`} className="link text-sm">
        &larr; Back to trip
      </Link>
      <h1 className="mt-2 mb-4 text-2xl font-bold">Edit trip</h1>
      <TripForm initialValues={tripToFormValues(trip)} submitLabel="Save changes" onSubmit={onSubmit} serverError={error} />
    </div>
  )
}
