import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatRange } from '../lib/dates'
import { listMyTripChoices, setTripPublic } from '../lib/trips'

/** On Explore: lets the signed-in user post one of their private trips to the feed, or start a new one. */
export function PostTrip({ userId }: { userId: string }) {
  const queryClient = useQueryClient()
  const panelId = useId()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const mine = useQuery({ queryKey: ['trips', 'private-choices', userId], queryFn: () => listMyTripChoices(userId, true), enabled: open })

  async function post(id: string, name: string) {
    setBusy(id)
    setMessage(null)
    try {
      await setTripPublic(id, true)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['explore'] }),
        queryClient.invalidateQueries({ queryKey: ['trips'] }),
        queryClient.invalidateQueries({ queryKey: ['trip', id] }),
      ])
      setMessage({ ok: true, text: `Posted "${name}".` })
    } catch {
      setMessage({ ok: false, text: 'Could not post the trip. Try again.' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mb-4">
      <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)} className="btn btn-primary">
        Post a trip
      </button>
      {open && (
        <div id={panelId} role="group" aria-label="Post a trip" className="card mt-2 p-3">
          <p className="text-sm text-stone-600">Posting makes a trip public: everyone can see it here, like it and comment on it. You can make it private again from the trip's page.</p>
          {mine.isPending && <p className="mt-2 text-sm text-stone-600">Loading your trips...</p>}
          {mine.error && <p className="mt-2 text-sm text-red-700">Could not load your trips.</p>}
          {mine.data && mine.data.length === 0 && <p className="mt-2 text-sm">You have no private trips waiting to be posted.</p>}
          <div className="mt-2 space-y-2">
            {mine.data?.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 text-sm break-words">
                  <span className="font-medium">{t.name}</span>{' '}
                  <span className="text-stone-600">
                    {t.locations?.name} &middot; {formatRange(t.start_date, t.end_date)}
                  </span>
                </span>
                <button type="button" disabled={busy !== null} onClick={() => post(t.id, t.name)} aria-label={`Post ${t.name}`} className="btn btn-sm btn-secondary shrink-0">
                  {busy === t.id ? 'Posting...' : 'Post'}
                </button>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm">
            <Link to="/trips/new" className="link">
              Plan a new trip
            </Link>{' '}
            and tick "Make this trip public" to post it straight away.
          </p>
        </div>
      )}
      <p aria-live="polite" className={`mt-1 text-sm ${message?.ok === false ? 'text-red-700' : 'text-green-800'}`}>
        {message?.text}
      </p>
    </div>
  )
}
