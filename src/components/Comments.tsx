import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { timeAgo } from '../lib/dates'
import { avatarUrl } from '../lib/profile'
import { addComment, COMMENT_MAX, deleteComment, listComments } from '../lib/social'
import { Avatar } from './Avatar'
import { Spinner } from './Spinner'

/** The comments under a public trip, with a box to add one. */
export function Comments({ tripId, tripOwnerId }: { tripId: string; tripOwnerId: string }) {
  const { user } = useAuth()
  const location = useLocation()
  const queryClient = useQueryClient()
  const { data, isPending, error } = useQuery({ queryKey: ['comments', tripId], queryFn: () => listComments(tripId) })
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function refresh() {
    await Promise.all([queryClient.invalidateQueries({ queryKey: ['comments', tripId] }), queryClient.invalidateQueries({ queryKey: ['explore'] })])
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    setProblem(null)
    try {
      await addComment(tripId, text)
      setText('')
      await refresh()
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'Could not post the comment.')
    } finally {
      setBusy(false)
    }
  }

  async function onDelete(id: number) {
    setProblem(null)
    try {
      await deleteComment(id)
      await refresh()
    } catch {
      setProblem('Could not delete the comment.')
    }
  }

  return (
    <section id="comments" aria-labelledby="comments-h" className="mt-8">
      <h2 id="comments-h" className="mb-2 text-lg font-semibold">
        Comments{data && data.length > 0 ? ` (${data.length})` : ''}
      </h2>
      {isPending && <Spinner />}
      {error && <p className="text-red-700">Could not load comments.</p>}
      {data && data.length === 0 && <p className="text-stone-600">No comments yet.</p>}
      {data && data.length > 0 && (
        <ul className="space-y-3">
          {data.map((c) => (
            <li key={c.id} data-comment className="flex gap-3">
              <Avatar name={c.profiles?.display_name ?? '?'} url={avatarUrl(c.user_id, c.profiles?.avatar_updated_at)} size={32} />
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <Link to={`/u/${c.profiles?.username}`} className="font-medium hover:underline">
                    {c.profiles?.display_name}
                  </Link>{' '}
                  <span className="text-stone-600">&middot; {timeAgo(c.created_at)}</span>
                </p>
                <p className="break-words whitespace-pre-wrap">{c.body}</p>
              </div>
              {user && (c.user_id === user.id || tripOwnerId === user.id) && (
                <button type="button" onClick={() => onDelete(c.id)} aria-label={`Delete comment by ${c.profiles?.display_name}`} className="link shrink-0 cursor-pointer self-start text-sm">
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {user ? (
        <form onSubmit={onSubmit} className="mt-4">
          <label htmlFor="comment" className="block text-sm font-medium">
            Add a comment
          </label>
          <textarea id="comment" rows={2} maxLength={COMMENT_MAX} value={text} onChange={(e) => setText(e.target.value)} className="input" />
          <button disabled={busy || !text.trim()} className="btn btn-sm btn-primary mt-2">
            {busy ? 'Posting...' : 'Post comment'}
          </button>
        </form>
      ) : (
        <p className="mt-4 text-sm">
          <Link to="/login" state={{ from: location.pathname }} className="link">
            Log in
          </Link>{' '}
          to like or comment.
        </p>
      )}
      {problem && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {problem}
        </p>
      )}
    </section>
  )
}
