import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { listConnections } from '../lib/connections'
import { sendMessage } from '../lib/messages'

interface Props {
  tripId: string
  /** True when the trip is private: sending it lets the receiver open it. */
  isPrivate?: boolean
}

/** Sends a trip to one of the signed-in user's connections as a message. Hidden for visitors. */
export function SendTripButton({ tripId, isPrivate = false }: Props) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const panelId = useId()
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState<string[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const connections = useQuery({ queryKey: ['connections'], queryFn: listConnections, enabled: open && !!user })

  if (!user) return null
  const people = connections.data?.filter((c) => c.status === 'accepted') ?? []

  async function send(otherId: string) {
    setBusy(otherId)
    setError(null)
    try {
      await sendMessage(otherId, '', tripId)
      setSent((s) => [...s, otherId])
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['conversations'] }), queryClient.invalidateQueries({ queryKey: ['thread', otherId] })])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send the trip.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded border border-stone-300 bg-white px-3 text-sm text-stone-700 hover:border-amber-700 sm:min-h-9"
      >
        <span aria-hidden="true">✉</span> Send
      </button>
      {open && (
        <div id={panelId} role="group" aria-label="Send this trip to a connection" className="basis-full rounded border border-stone-300 bg-stone-50 p-3 text-sm">
          <p className="font-medium">Send this trip to a connection</p>
          {isPrivate && <p className="mt-1 text-stone-600">This trip is private. The person you send it to will be able to open it until you unsend the message.</p>}
          {connections.isPending && <p className="mt-2 text-stone-600">Loading...</p>}
          {connections.error && <p className="mt-2 text-red-700">Could not load your connections.</p>}
          {connections.data && people.length === 0 && <p className="mt-2 text-stone-600">You have no connections yet. Open someone's page and choose Connect.</p>}
          <div className="mt-2 space-y-2">
            {people.map((p) => (
              <div key={p.other_id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 break-words">
                  {p.display_name} <span className="text-stone-600">@{p.username}</span>
                </span>
                {sent.includes(p.other_id) ? (
                  <Link to={`/messages/${p.username}`} className="link shrink-0">
                    Sent. Open chat
                  </Link>
                ) : (
                  <button type="button" disabled={busy !== null} onClick={() => send(p.other_id)} aria-label={`Send to ${p.display_name}`} className="btn btn-sm btn-secondary shrink-0">
                    {busy === p.other_id ? 'Sending...' : 'Send'}
                  </button>
                )}
              </div>
            ))}
          </div>
          {error && (
            <p role="alert" className="mt-2 text-red-700">
              {error}
            </p>
          )}
        </div>
      )}
    </>
  )
}
