import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { Avatar } from '../components/Avatar'
import { ConnectButton } from '../components/ConnectButton'
import { Spinner } from '../components/Spinner'
import { getConnectionWith } from '../lib/connections'
import { formatRange, timeAgo } from '../lib/dates'
import { deleteMessage, listMessages, markConversationRead, MESSAGE_MAX, sendMessage, THREAD_PAGE, type Message } from '../lib/messages'
import { avatarUrl, getProfileByUsername } from '../lib/profile'
import { listMyTripChoices } from '../lib/trips'
import { usePageTitle } from '../lib/usePageTitle'
import { NotFoundPage } from './NotFoundPage'

/** A private conversation with one connection (/messages/<username>). */
export function ConversationPage() {
  const { username = '' } = useParams()
  const { user } = useAuth()
  const me = user!.id
  const queryClient = useQueryClient()
  const [limit, setLimit] = useState(THREAD_PAGE)
  const bottom = useRef<HTMLDivElement>(null)

  const profile = useQuery({ queryKey: ['user', username.toLowerCase()], queryFn: () => getProfileByUsername(username) })
  const other = profile.data && profile.data.id !== me ? profile.data : null
  const otherId = other?.id
  const connection = useQuery({ queryKey: ['connection', otherId, me], queryFn: () => getConnectionWith(me, otherId!), enabled: !!otherId })
  // Checked again every 5 seconds while the conversation is open, so replies appear without reloading.
  const thread = useQuery({
    queryKey: ['thread', otherId, limit],
    queryFn: () => listMessages(me, otherId!, limit),
    enabled: !!otherId,
    refetchInterval: 5_000,
    placeholderData: (previous) => previous,
  })

  usePageTitle(other ? `Chat with ${other.display_name}` : 'Messages')

  const messages = thread.data?.messages
  const lastId = messages?.at(-1)?.id
  const hasUnread = !!messages?.some((m) => m.recipient_id === me && !m.read_at)

  // Keep the newest message in view.
  useEffect(() => {
    if (lastId) bottom.current?.scrollIntoView({ block: 'nearest' })
  }, [lastId])

  // Opening the conversation marks what they sent as read.
  useEffect(() => {
    if (!hasUnread || !otherId) return
    void markConversationRead(otherId)
      .then(() => Promise.all(['inbox-count', 'conversations'].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))))
      .catch(() => {
        // Not being able to mark as read is not worth interrupting the conversation for.
      })
  }, [hasUnread, lastId, otherId, queryClient])

  if (profile.isPending) return <Spinner />
  if (profile.error) return <p role="alert" className="text-red-700">Could not load this conversation: {profile.error.message}</p>
  if (!other) return <NotFoundPage />

  const connected = connection.data?.kind === 'connected'

  async function refresh() {
    await Promise.all(['thread', 'conversations'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })))
  }

  return (
    <div>
      <Link to="/messages" className="link text-sm">
        &larr; Messages
      </Link>
      <div className="mt-2 mb-4 flex items-center gap-3">
        <Avatar name={other.display_name} url={avatarUrl(other.id, other.avatar_updated_at)} size={48} />
        <div className="min-w-0">
          <h1 className="text-xl font-bold break-words">{other.display_name}</h1>
          <Link to={`/u/${other.username}`} className="link text-sm">
            @{other.username}
          </Link>
        </div>
      </div>

      {thread.isPending && <Spinner />}
      {thread.error && (
        <p role="alert" className="text-red-700">
          Could not load messages: {thread.error.message}
        </p>
      )}
      {thread.data?.hasMore && (
        <button type="button" onClick={() => setLimit(limit + THREAD_PAGE)} className="btn btn-sm btn-secondary mb-3">
          Show earlier messages
        </button>
      )}
      {messages && messages.length === 0 && connected && <p className="empty">No messages yet. Say hello, or send one of your trips.</p>}
      {messages && messages.length > 0 && (
        <ol role="log" aria-label={`Messages with ${other.display_name}`} className="space-y-2">
          {messages.map((m) => (
            <Bubble key={m.id} m={m} mine={m.sender_id === me} otherName={other.display_name} onDeleted={refresh} />
          ))}
        </ol>
      )}
      <div ref={bottom} />

      {connection.isPending ? null : connected ? (
        <Composer me={me} otherId={other.id} otherName={other.display_name} onSent={refresh} />
      ) : (
        <div className="card mt-4 p-3">
          <p className="mb-2 text-sm">You can message each other once you are connected.</p>
          <ConnectButton other={other} />
        </div>
      )}
    </div>
  )
}

function Bubble({ m, mine, otherName, onDeleted }: { m: Message; mine: boolean; otherName: string; onDeleted: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function unsend() {
    setBusy(true)
    setFailed(false)
    try {
      await deleteMessage(m.id)
      await onDeleted()
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  return (
    <li data-message className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
      <div className={`max-w-[85%] rounded-lg border px-3 py-2 ${mine ? 'border-amber-300 bg-amber-100' : 'border-stone-300 bg-white'}`}>
        <span className="sr-only">{mine ? 'You' : otherName}: </span>
        {m.body && <p className="break-words whitespace-pre-wrap">{m.body}</p>}
        {m.trips ? (
          <Link to={`/trips/${m.trips.id}`} data-shared-trip className="mt-1 block rounded border border-stone-300 bg-white p-2 hover:border-amber-700">
            <span className="block text-xs text-stone-600">Trip{!m.trips.is_public && ' (private, shared with you here)'}</span>
            <span className="block font-medium break-words">{m.trips.name}</span>
            <span className="block text-sm break-words text-stone-600">
              {m.trips.locations?.name} &middot; {formatRange(m.trips.start_date, m.trips.end_date)}
            </span>
          </Link>
        ) : (
          (m.trip_id || !m.body) && <p className="text-sm text-stone-600 italic">A trip was sent here, but it is no longer available.</p>
        )}
      </div>
      <p className="mt-0.5 text-xs text-stone-600">
        {timeAgo(m.created_at)}
        {mine && m.read_at && ' · Seen'}
        {mine && (
          <>
            {' · '}
            <button type="button" disabled={busy} onClick={unsend} className="link cursor-pointer">
              Unsend
            </button>
          </>
        )}
        {failed && <span role="alert" className="text-red-700"> Could not unsend.</span>}
      </p>
    </li>
  )
}

function Composer({ me, otherId, otherName, onSent }: { me: string; otherId: string; otherName: string; onSent: () => Promise<void> }) {
  const [text, setText] = useState('')
  const [tripId, setTripId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const trips = useQuery({ queryKey: ['trips', 'choices', me], queryFn: () => listMyTripChoices(me) })
  const chosen = trips.data?.find((t) => t.id === tripId)
  const canSend = !busy && (text.trim() !== '' || tripId !== '')

  async function send() {
    if (!canSend) return
    setBusy(true)
    setError(null)
    try {
      await sendMessage(otherId, text, tripId || null)
      setText('')
      setTripId('')
      await onSent()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send the message.')
    } finally {
      setBusy(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void send()
  }

  // Enter sends; Shift+Enter starts a new line.
  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      void send()
    }
  }

  return (
    <form onSubmit={onSubmit} className="card mt-4 space-y-2 p-3">
      <div>
        <label htmlFor="message" className="block text-sm font-medium">
          Message
        </label>
        <textarea id="message" rows={2} maxLength={MESSAGE_MAX} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown} aria-describedby="message-hint" className="input" />
        <p id="message-hint" className="mt-1 text-xs text-stone-600">
          Enter sends. Shift+Enter starts a new line.
        </p>
      </div>
      {trips.data && trips.data.length > 0 && (
        <div>
          <label htmlFor="attach" className="block text-sm font-medium">
            Send one of your trips (optional)
          </label>
          <select id="attach" value={tripId} onChange={(e) => setTripId(e.target.value)} className="input">
            <option value="">No trip</option>
            {trips.data.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
                {t.is_public ? '' : ' (private)'}
              </option>
            ))}
          </select>
          {chosen && !chosen.is_public && (
            <p className="mt-1 text-sm text-stone-600">
              This trip is private. {otherName} will be able to open it until you unsend the message.
            </p>
          )}
        </div>
      )}
      <button disabled={!canSend} className="btn btn-primary">
        {busy ? 'Sending...' : 'Send'}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </form>
  )
}
