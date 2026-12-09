import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../lib/usePageTitle'

export function HomePage() {
  const { user } = useAuth()
  usePageTitle()
  return (
    <div className="mt-8 text-center">
      <h1 className="text-3xl font-bold">Your No. 1 trip planner</h1>
      <p className="mt-2 text-stone-600">Plan trips, add stops, see them on a map, and come back to them anytime.</p>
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
