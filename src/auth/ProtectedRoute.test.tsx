// @vitest-environment jsdom
import type { User } from '@supabase/supabase-js'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { AuthContext, type AuthState } from './AuthContext'
import { GuestRoute, ProtectedRoute } from './ProtectedRoute'

afterEach(cleanup)

const loggedOut: AuthState = { session: null, user: null, loading: false }
const loggedIn: AuthState = { session: null, user: { id: 'u1' } as User, loading: false }
const checking: AuthState = { session: null, user: null, loading: true }

function renderAt(path: string, auth: AuthState) {
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/trips" element={<p>secret trips</p>} />
          </Route>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<p>login form</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('route guards', () => {
  it('sends a logged-out visitor from a protected page to login', () => {
    renderAt('/trips', loggedOut)
    expect(screen.getByText('login form')).toBeTruthy()
    expect(screen.queryByText('secret trips')).toBeNull()
  })
  it('lets a logged-in user through', () => {
    renderAt('/trips', loggedIn)
    expect(screen.getByText('secret trips')).toBeTruthy()
  })
  it('sends a logged-in user away from the login page', () => {
    renderAt('/login', loggedIn)
    expect(screen.getByText('secret trips')).toBeTruthy()
  })
  it('sends a logged-in user back to the page they originally asked for', () => {
    render(
      <AuthContext.Provider value={loggedIn}>
        <MemoryRouter initialEntries={[{ pathname: '/login', state: { from: '/profile' } }]}>
          <Routes>
            <Route path="/profile" element={<p>profile page</p>} />
            <Route path="/trips" element={<p>secret trips</p>} />
            <Route element={<GuestRoute />}>
              <Route path="/login" element={<p>login form</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    )
    expect(screen.getByText('profile page')).toBeTruthy()
  })
  it('shows a spinner, and no protected content, while the session is being checked', () => {
    renderAt('/trips', checking)
    expect(screen.getByRole('status')).toBeTruthy()
    expect(screen.queryByText('secret trips')).toBeNull()
    expect(screen.queryByText('login form')).toBeNull()
  })
})
