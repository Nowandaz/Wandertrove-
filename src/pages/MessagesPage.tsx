import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { Spinner } from '../components/Spinner'
import { acceptConnection, listConnections, removeConnection, type Connection } from '../lib/connections'
import { timeAgo } from '../lib/dates'
import { listConversations } from '../lib/messages'
import { avatarUrl } from '../lib/profile'
import { usePageTitle } from '../lib/usePageTitle'

/** The inbox: requests waiting for an answer, conversations, and everyone you are connected with. */
export function MessagesPage() {
  usePageTitle('Messages')
  const queryClient = useQueryClient()
  // Checked again every 15 seconds while the page is open, so new messages and requests show up.
  const connections = useQuery({ queryKey: ['connections'], queryFn: listConnections, refetchInterval: 15_000 })
  const conversations = useQuery({ queryKey: ['conversations'], queryFn: listConversations, refetchInterval: 15_000 })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      await Promise.all(['connection', 'connections', 'inbox-count'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })))
    } catch {
      setError('That did not work. Try again.')
    } finally {
      setBusy(false)
    }
  }

  if (connections.isPending || conversations.isPending) return <Spinner />
  if (connections.error || conversations.error) {
    return (
      <p role="alert" className="text-red-700">
        Could not load your messages: {(connections.error ?? conversations.error)?.message}
      </p>
    )
  }

  const incoming = connections.data.filter((c) => c.status === 'pending' && c.incoming)
  const outgoing = connections.data.filter((c) => c.status === 'pending' && !c.incoming)
  const accepted = connections.data.filter((c) => c.status === 'accepted')
  const nothing = connections.data.length === 0 && conversations.data.length === 0

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Messages</h1>
      {error && (
        <p role="alert" className="mb-3 text-red-700">
          {error}
        </p>
      )}
      {nothing && (
        <p className="empty">
          Nobody here yet. Find someone on{' '}
          <Link to="/explore" className="link">
            Explore
          </Link>
          , open their page and choose Connect. Once they accept, you can message each other and send trips.
        </p>
      )}

      {incoming.length > 0 && (
        <section aria-labelledby="requests-h" className="mb-6">
          <h2 id="requests-h" className="mb-2 text-lg font-semibold">
            Requests ({incoming.length})
          </h2>
          <ul className="space-y-2">
            {incoming.map((c) => (
              <li key={c.id} className="card flex flex-wrap items-center gap-3 p-3">
                <Person c={c} />
                <div className="ml-auto flex gap-2">
                  <button type="button" disabled={busy} onClick={() => run(() => acceptConnection(c.id))} aria-label={`Accept ${c.display_name}`} className="btn btn-sm btn-primary">
                    Accept
                  </button>
                  <button type="button" disabled={busy} onClick={() => run(() => removeConnection(c.id))} aria-label={`Decline ${c.display_name}`} className="btn btn-sm btn-secondary">
                    Decline
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {conversations.data.length > 0 && (
        <section aria-labelledby="conversations-h" className="mb-6">
          <h2 id="conversations-h" className="mb-2 text-lg font-semibold">
            Conversations
          </h2>
          <ul className="space-y-2">
            {conversations.data.map((c) => {
              const unread = Number(c.unread_count)
              const preview = c.last_body || (c.last_has_trip ? 'Sent a trip' : '')
              return (
                <li key={c.other_id} className="card relative flex items-center gap-3 p-3 focus-within:border-amber-700 hover:border-amber-700">
                  <Avatar name={c.display_name} url={avatarUrl(c.other_id, c.avatar_updated_at)} />
                  <div className="min-w-0 flex-1">
                    <p className={unread > 0 ? 'font-bold' : 'font-medium'}>
                      <Link to={`/messages/${c.username}`} className="after:absolute after:inset-0">
                        {c.display_name}
                      </Link>{' '}
                      <span className="text-sm font-normal text-stone-600">&middot; {timeAgo(c.last_at)}</span>
                    </p>
                    <p className={`truncate text-sm ${unread > 0 ? 'text-stone-900' : 'text-stone-600'}`}>
                      {c.last_from_me && 'You: '}
                      {preview}
                    </p>
                  </div>
                  {unread > 0 && (
                    <span className="shrink-0 rounded-full bg-amber-800 px-2 py-0.5 text-xs font-bold text-white">
                      {unread}
                      <span className="sr-only"> unread</span>
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {(accepted.length > 0 || outgoing.length > 0) && (
        <section aria-labelledby="connections-h">
          <h2 id="connections-h" className="mb-2 text-lg font-semibold">
            Connections
          </h2>
          <ul className="space-y-2">
            {accepted.map((c) => (
              <li key={c.id} className="card flex flex-wrap items-center gap-3 p-3">
                <Person c={c} />
                <Link to={`/messages/${c.username}`} aria-label={`Message ${c.display_name}`} className="btn btn-sm btn-secondary ml-auto">
                  Message
                </Link>
              </li>
            ))}
            {outgoing.map((c) => (
              <li key={c.id} className="card flex flex-wrap items-center gap-3 p-3">
                <Person c={c} />
                <span className="ml-auto text-sm text-stone-600">Request sent</span>
                <button type="button" disabled={busy} onClick={() => run(() => removeConnection(c.id))} aria-label={`Cancel request to ${c.display_name}`} className="btn btn-sm btn-secondary">
                  Cancel
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Person({ c }: { c: Connection }) {
  return (
    <>
      <Avatar name={c.display_name} url={avatarUrl(c.other_id, c.avatar_updated_at)} />
      <div className="min-w-0">
        <p className="font-medium break-words">{c.display_name}</p>
        <Link to={`/u/${c.username}`} className="link text-sm">
          @{c.username}
        </Link>
      </div>
    </>
  )
}
