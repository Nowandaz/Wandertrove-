import { useQuery } from '@tanstack/react-query'
import { Suspense, useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { countIncomingRequests } from '../lib/connections'
import { countUnread } from '../lib/messages'
import { supabase } from '../lib/supabase'
import { ErrorBoundary } from './ErrorBoundary'
import { OfflineBanner } from './OfflineBanner'
import { Spinner } from './Spinner'

const navLink = 'inline-flex min-h-11 items-center rounded px-2 hover:underline aria-[current=page]:font-semibold aria-[current=page]:underline sm:min-h-0'
const navButton = 'inline-flex min-h-11 cursor-pointer items-center rounded border border-white/70 px-3 hover:bg-white/10 sm:min-h-9'

export function Layout() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const firstRender = useRef(true)
  // Unread messages plus connection requests waiting for an answer, checked every half minute.
  const inbox = useQuery({
    queryKey: ['inbox-count', user?.id],
    queryFn: async () => (await Promise.all([countUnread(user!.id), countIncomingRequests(user!.id)])).reduce((a, b) => a + b, 0),
    enabled: !!user,
    refetchInterval: 30_000,
  })
  const waiting = inbox.data ?? 0

  // After moving to another page, put keyboard and screen-reader focus at the top of the new content.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    main.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [pathname])

  async function logOut() {
    // Step onto a public page first. Otherwise, logging out from a protected page makes the route
    // guard remember that page, and the next login returns there instead of starting at My trips.
    navigate('/', { replace: true })
    await supabase.auth.signOut()
    navigate('/login', { replace: true })
  }

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-amber-900">
        Skip to content
      </a>
      <header className="border-b border-stone-300 bg-amber-900 text-white">
        <nav aria-label="Main" className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-4 px-4 py-2 sm:py-3">
          <Link to="/" className="inline-flex min-h-11 items-center text-lg font-semibold">
            WanderTrove
          </Link>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm sm:gap-x-3">
            <NavLink to="/explore" className={navLink}>
              Explore
            </NavLink>
            {user ? (
              <>
                <NavLink to="/trips" className={navLink}>
                  My trips
                </NavLink>
                <NavLink to="/messages" className={navLink}>
                  Messages
                  {waiting > 0 && (
                    <span className="ml-1 rounded-full bg-white px-1.5 text-xs font-bold text-amber-900">
                      {waiting > 99 ? '99+' : waiting}
                      <span className="sr-only"> waiting</span>
                    </span>
                  )}
                </NavLink>
                <NavLink to="/profile" className={navLink}>
                  Profile
                </NavLink>
                <button type="button" onClick={logOut} className={navButton}>
                  Log out
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={navLink}>
                  Log in
                </NavLink>
                <Link to="/signup" className={navButton}>
                  Sign up
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>
      <OfflineBanner />
      <main id="main" ref={main} tabIndex={-1} className="mx-auto max-w-3xl p-4 pb-12 outline-none">
        {/* The key gives every page a fresh boundary, so leaving a crashed page clears the error. */}
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<Spinner />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
    </>
  )
}
