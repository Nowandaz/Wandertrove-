import { Link } from 'react-router-dom'
import { formatRange } from '../lib/dates'
import { avatarUrl } from '../lib/profile'
import type { PublicTrip } from '../lib/trips'
import { Avatar } from './Avatar'

interface Props {
  trips: PublicTrip[]
  /** Dimmed while the next page is loading. */
  busy?: boolean
  /** Hide "by @name" when the whole list is one person's (their profile page). */
  showAuthor?: boolean
}

export function PublicTripList({ trips, busy = false, showAuthor = true }: Props) {
  return (
    <ul aria-busy={busy} className={`space-y-3 ${busy ? 'opacity-60' : ''}`}>
      {trips.map((t) => (
        <li key={t.id} className="card relative flex items-center gap-3 p-4 focus-within:border-amber-700 hover:border-amber-700">
          <Avatar name={t.display_name} url={avatarUrl(t.user_id, t.avatar_updated_at)} />
          <div className="min-w-0">
            <h2 className="font-semibold break-words">
              {/* The ::after layer makes the whole card open the trip, while the author link below stays separate. */}
              <Link to={`/trips/${t.id}`} className="after:absolute after:inset-0">
                {t.name}
              </Link>
            </h2>
            <p className="text-sm break-words text-stone-600">
              {t.location_name} &middot; {formatRange(t.start_date, t.end_date)}
            </p>
            {showAuthor && (
              <p className="text-sm text-stone-600">
                by{' '}
                <Link to={`/u/${t.username}`} className="link relative z-10">
                  @{t.username}
                </Link>
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
