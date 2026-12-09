import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Spinner } from '../components/Spinner'
import { useAuth } from './useAuth'

/** Wrap routes that need a logged-in user. This only improves the experience: the real protection is Row Level Security. */
export function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <Spinner />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}

/** For login and sign-up pages: send people who are already logged in to the app. */
export function GuestRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Spinner />
  // Someone who was sent here from a protected page goes back to that page once they are logged in.
  // This also wins the race where the login form navigates before the new session has been noticed.
  const from = (location.state as { from?: string } | null)?.from
  if (user) return <Navigate to={from?.startsWith('/') ? from : '/trips'} replace />
  return <Outlet />
}
