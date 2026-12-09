import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { TripForm } from '../components/TripForm'
import type { TripFormValues } from '../lib/schemas'
import { createTrip } from '../lib/trips'
import { usePageTitle } from '../lib/usePageTitle'

export function NewTripPage() {
  usePageTitle('Add new trip')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(values: TripFormValues) {
    setError(null)
    try {
      const id = await createTrip(values)
      await queryClient.invalidateQueries({ queryKey: ['trips'] })
      await queryClient.invalidateQueries({ queryKey: ['explore'] })
      navigate(`/trips/${id}`, { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the trip')
    }
  }

  return (
    <div>
      <Link to="/trips" className="link text-sm">
        &larr; My trips
      </Link>
      <h1 className="mt-2 mb-4 text-2xl font-bold">Add new trip</h1>
      <TripForm submitLabel="Save trip" onSubmit={onSubmit} serverError={error} />
    </div>
  )
}
