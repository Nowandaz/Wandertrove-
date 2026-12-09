import { Link } from 'react-router-dom'
import { formatRange, timeAgo, todayIso } from '../lib/dates'
import { avatarUrl } from '../lib/profile'
import type { PublicTrip } from '../lib/trips'
import { Avatar } from './Avatar'
import { LikeButton } from './LikeButton'
import { SendTripButton } from './SendTripButton'
import { ShareButton } from './ShareButton'

interface Props {
  trips: PublicTrip[]
  /** Dimmed while the next page is loading. */
  busy?: boolean
  /** Hide the author line when the whole list is one person's (their profile page). */
  showAuthor?: boolean
}

/** The feed: each posted trip with who posted it, a preview, and like / comment / share / send. */
export function PublicTripList({ trips, busy = false, showAuthor = true }: Props) {
  const today = todayIso()
  return (
    <ul aria-busy={busy} className={`space-y-3 ${busy ? 'opacity-60' : ''}`}>
      {trips.map((t) => (
        <li key={t.id} data-post className="card p-4">
          {showAuthor && (
            <div className="mb-2 flex items-center gap-2">
              <Avatar name={t.display_name} url={avatarUrl(t.user_id, t.avatar_updated_at)} size={36} />
              <p className="min-w-0 text-sm break-words text-stone-600">
                <span className="font-medium text-stone-900">{t.display_name}</span>{' '}
                <Link to={`/u/${t.username}`} className="link">
                  @{t.username}
                </Link>{' '}
                &middot; {timeAgo(t.posted_at)}
              </p>
            </div>
          )}
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 text-lg font-semibold break-words">
              <Link to={`/trips/${t.id}`} className="hover:underline">
                {t.name}
              </Link>
            </h2>
            {/* A trip can be posted before it happens (a plan) or afterwards (a trip report). */}
            <span className={`mt-1 shrink-0 rounded px-2 py-0.5 text-xs ${t.end_date < today ? 'bg-stone-200 text-stone-800' : 'bg-sky-100 text-sky-900'}`}>
              {t.end_date < today ? 'Done' : t.start_date <= today ? 'Happening now' : 'Planned'}
            </span>
          </div>
          <p className="text-sm break-words text-stone-600">
            {t.location_name} &middot; {formatRange(t.start_date, t.end_date)}
            {Number(t.stop_count) > 0 && ` · ${t.stop_count} ${Number(t.stop_count) === 1 ? 'stop' : 'stops'}`}
          </p>
          {t.notes_preview && <p className="mt-2 line-clamp-3 break-words whitespace-pre-wrap">{t.notes_preview}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <LikeButton tripId={t.id} liked={t.liked_by_me} count={Number(t.like_count)} />
            <Link
              to={`/trips/${t.id}#comments`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded border border-stone-300 bg-white px-3 text-sm text-stone-700 hover:border-amber-700 sm:min-h-9"
            >
              <span aria-hidden="true">💬</span>
              <span className="sr-only">Comments:</span> {Number(t.comment_count)}
            </Link>
            <ShareButton path={`/trips/${t.id}`} title={t.name} />
            <SendTripButton tripId={t.id} />
          </div>
        </li>
      ))}
    </ul>
  )
}
