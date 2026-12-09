import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { acceptConnection, getConnectionWith, removeConnection, requestConnection } from '../lib/connections'

interface Props {
  other: { id: string; username: string; display_name: string }
}

/** Connect / accept / message controls for another person. Shows nothing on your own page. */
export function ConnectButton({ other }: Props) {
  const { user } = useAuth()
  const location = useLocation()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const me = user?.id
  const state = useQuery({
    queryKey: ['connection', other.id, me],
    queryFn: () => getConnectionWith(me!, other.id),
    enabled: !!me && me !== other.id,
  })

  if (me === other.id) return null
  if (!user) {
    return (
      <Link to="/login" state={{ from: location.pathname }} className="btn btn-sm btn-secondary">
        Log in to connect
      </Link>
    )
  }
  if (state.isPending) return null
  if (state.error) return <p className="text-sm text-red-700">Could not check your connection.</p>

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      await Promise.all(
        ['connection', 'connections', 'inbox-count', 'explore'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That did not work. Try again.')
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  const c = state.data
  return (
    <div className="flex flex-wrap items-center gap-2">
      {c.kind === 'none' && (
        <button type="button" disabled={busy} onClick={() => run(() => requestConnection(other.id))} className="btn btn-sm btn-primary">
          Connect
        </button>
      )}
      {c.kind === 'requested' && (
        <>
          <span className="text-sm text-stone-600">Request sent</span>
          <button type="button" disabled={busy} onClick={() => run(() => removeConnection(c.id))} className="btn btn-sm btn-secondary">
            Cancel request
          </button>
        </>
      )}
      {c.kind === 'incoming' && (
        <>
          <span className="text-sm">{other.display_name} wants to connect</span>
          <button type="button" disabled={busy} onClick={() => run(() => acceptConnection(c.id))} className="btn btn-sm btn-primary">
            Accept
          </button>
          <button type="button" disabled={busy} onClick={() => run(() => removeConnection(c.id))} className="btn btn-sm btn-secondary">
            Decline
          </button>
        </>
      )}
      {c.kind === 'connected' && (
        <>
          <Link to={`/messages/${other.username}`} className="btn btn-sm btn-primary">
            Message
          </Link>
          {confirming ? (
            <>
              <span className="text-sm">End this connection?</span>
              <button type="button" disabled={busy} onClick={() => run(() => removeConnection(c.id))} className="btn btn-sm btn-danger">
                Yes, remove
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="btn btn-sm btn-secondary">
                Keep
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="btn btn-sm btn-secondary">
              Remove connection
            </button>
          )}
        </>
      )}
      {error && (
        <span role="alert" className="text-sm text-red-700">
          {error}
        </span>
      )}
    </div>
  )
}
