import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { copyTrip } from '../lib/trips'

interface Props {
  tripId: string
  /** Needed when the trip is only visible through its share link. */
  shareToken?: string
  label: string
}

/** Saves a private copy of a trip to the signed-in user's list and opens it. Visitors are sent to log in first. */
export function CopyTripButton({ tripId, shareToken, label }: Props) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  if (!user) {
    return (
      <Link to="/login" state={{ from: location.pathname + location.search }} className="btn btn-secondary">
        Log in to save a copy
      </Link>
    )
  }

  async function onCopy() {
    setBusy(true)
    setFailed(false)
    try {
      const id = await copyTrip(tripId, shareToken)
      await queryClient.invalidateQueries({ queryKey: ['trips'] })
      navigate(`/trips/${id}`)
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" disabled={busy} onClick={onCopy} className="btn btn-secondary">
        {busy ? 'Copying...' : label}
      </button>
      {failed && (
        <span role="alert" className="text-sm text-red-700">
          Could not copy the trip. Try again.
        </span>
      )}
    </>
  )
}
