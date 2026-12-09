import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

export function HomePage() {
  const { user } = useAuth()
  return (
    <div className="mt-8 text-center">
      <h1 className="text-3xl font-bold">Your No. 1 trip planner</h1>
      <p className="mt-2 text-stone-600">Plan trips, add stops, and come back to them anytime.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/explore" className="rounded border border-amber-800 px-4 py-2 text-amber-800 hover:bg-amber-50">
          Explore trips
        </Link>
        {user ? (
          <Link to="/trips" className="rounded bg-amber-800 px-4 py-2 text-white hover:bg-amber-900">
            My trips
          </Link>
        ) : (
          <>
            <Link to="/signup" className="rounded bg-amber-800 px-4 py-2 text-white hover:bg-amber-900">
              Get started
            </Link>
            <Link to="/login" className="rounded border border-amber-800 px-4 py-2 text-amber-800 hover:bg-amber-50">
              Log in
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
