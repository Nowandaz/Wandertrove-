import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../lib/usePageTitle'

export function HomePage() {
  const { user } = useAuth()
  usePageTitle()
  return (
    <div className="mt-6 text-center">
      <img src="/logo.webp" alt="" width={160} height={170} className="mx-auto mb-4 h-40 w-auto" />
      <h1 className="text-3xl font-bold">Your No. 1 trip planner</h1>
      <p className="mt-2 text-stone-600">Plan trips, add stops and see them on a map. Post them for others to like and comment on, and message the people you connect with.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/explore" className="btn btn-secondary">
          Explore trips
        </Link>
        {user ? (
          <Link to="/trips" className="btn btn-primary">
            My trips
          </Link>
        ) : (
          <>
            <Link to="/signup" className="btn btn-primary">
              Get started
            </Link>
            <Link to="/login" className="btn btn-secondary">
              Log in
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
