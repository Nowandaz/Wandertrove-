import { useQuery } from '@tanstack/react-query'
import { useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { Avatar } from '../components/Avatar'
import { ConnectButton } from '../components/ConnectButton'
import { Pager } from '../components/Pager'
import { PublicTripList } from '../components/PublicTripList'
import { Spinner } from '../components/Spinner'
import { avatarUrl, getProfileByUsername } from '../lib/profile'
import { parsePage, totalPages } from '../lib/search'
import { listPublicTrips } from '../lib/trips'
import { usePageTitle } from '../lib/usePageTitle'
import { NotFoundPage } from './NotFoundPage'

/** Someone's public page (/u/<username>): who they are and the trips they have made public. */
export function UserPage() {
  const { username = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const page = parsePage(params.get('page'))
  const { user } = useAuth()

  const profile = useQuery({ queryKey: ['user', username.toLowerCase()], queryFn: () => getProfileByUsername(username) })
  const trips = useQuery({
    queryKey: ['explore', 'by', username.toLowerCase(), page, user?.id ?? null],
    queryFn: () => listPublicTrips({ username, page }),
    enabled: !!profile.data,
    placeholderData: (previous) => previous,
  })

  usePageTitle(profile.data ? `${profile.data.display_name} (@${profile.data.username})` : profile.isPending ? 'Profile' : 'Page not found')

  if (profile.isPending) return <Spinner />
  if (profile.error) return <p role="alert" className="text-red-700">Could not load this profile: {profile.error.message}</p>
  if (!profile.data) return <NotFoundPage />

  const person = profile.data
  const pages = trips.data ? totalPages(trips.data.count) : 1

  return (
    <div>
      <div className="flex items-center gap-4">
        <Avatar name={person.display_name} url={avatarUrl(person.id, person.avatar_updated_at)} size={72} />
        <div className="min-w-0">
          <h1 className="text-2xl font-bold break-words">{person.display_name}</h1>
          <p className="text-stone-600">
            @{person.username} &middot; joined {new Date(person.created_at).getFullYear()}
          </p>
        </div>
      </div>
      <div className="mt-3">
        <ConnectButton other={person} />
      </div>

      <h2 className="mt-6 mb-3 text-lg font-semibold">Public trips{trips.data && trips.data.count > 0 ? ` (${trips.data.count})` : ''}</h2>
      {trips.isPending && <Spinner />}
      {trips.error && (
        <p role="alert" className="text-red-700">
          Could not load trips: {trips.error.message}
        </p>
      )}
      {trips.data && trips.data.trips.length === 0 && <p className="empty">{page > 1 ? `There is no page ${page}.` : `${person.display_name} has not made any trips public yet.`}</p>}
      {trips.data && <PublicTripList trips={trips.data.trips} busy={trips.isPlaceholderData} showAuthor={false} />}
      <Pager page={page} pages={pages} onPage={(p) => setParams(p > 1 ? { page: String(p) } : {})} />
    </div>
  )
}
