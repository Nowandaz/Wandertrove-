import { Link, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { supabase } from '../lib/supabase'

export function Layout() {
  const { user } = useAuth()
  const navigate = useNavigate()

  async function logOut() {
    await supabase.auth.signOut()
    navigate('/login', { replace: true })
  }

  return (
    <>
      <header className="border-b border-stone-300 bg-amber-900 text-white">
        <nav className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 p-4">
          <Link to="/" className="text-lg font-semibold">
            WanderTrove
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <Link to="/explore" className="hover:underline">
              Explore
            </Link>
            {user ? (
              <>
                <Link to="/trips" className="hover:underline">
                  My trips
                </Link>
                <Link to="/profile" className="hover:underline">
                  Profile
                </Link>
                <button type="button" onClick={logOut} className="rounded border border-white/60 px-3 py-1 hover:bg-white/10">
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="hover:underline">
                  Log in
                </Link>
                <Link to="/signup" className="rounded border border-white/60 px-3 py-1 hover:bg-white/10">
                  Sign up
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-3xl p-4">
        <Outlet />
      </main>
    </>
  )
}
