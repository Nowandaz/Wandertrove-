import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { setLiked } from '../lib/social'

interface Props {
  tripId: string
  liked: boolean
  count: number
}

const chip = 'inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded border px-3 text-sm sm:min-h-9'

/** A heart with the number of likes. Responds at once, then confirms with the server. */
export function LikeButton({ tripId, liked, count }: Props) {
  const { user } = useAuth()
  const location = useLocation()
  const queryClient = useQueryClient()
  // While a change is being saved this holds the new value, so the heart does not wait for the network.
  const [pending, setPending] = useState<boolean | null>(null)
  const [failed, setFailed] = useState(false)

  if (!user) {
    return (
      <Link to="/login" state={{ from: location.pathname + location.search }} className={`${chip} border-stone-300 bg-white text-stone-700 hover:border-amber-700`}>
        <span aria-hidden="true">♡</span>
        <span className="sr-only">Log in to like. Likes:</span> {count}
      </Link>
    )
  }
  const userId = user.id
  const shownLiked = pending ?? liked
  const shownCount = Math.max(0, count + (pending === null || pending === liked ? 0 : pending ? 1 : -1))

  async function toggle() {
    const next = !shownLiked
    setPending(next)
    setFailed(false)
    try {
      await setLiked(tripId, userId, next)
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['explore'] }), queryClient.invalidateQueries({ queryKey: ['likes', tripId] })])
    } catch {
      setFailed(true)
    } finally {
      setPending(null)
    }
  }

  return (
    <>
      <button
        type="button"
        aria-pressed={shownLiked}
        disabled={pending !== null}
        onClick={toggle}
        className={`${chip} ${shownLiked ? 'border-red-300 bg-red-50 text-red-700' : 'border-stone-300 bg-white text-stone-700 hover:border-amber-700'}`}
      >
        <span aria-hidden="true">{shownLiked ? '♥' : '♡'}</span>
        <span className="sr-only">Like</span> {shownCount}
      </button>
      {failed && (
        <span role="alert" className="text-sm text-red-700">
          Could not save your like.
        </span>
      )}
    </>
  )
}
