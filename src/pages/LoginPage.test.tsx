// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const signInWithPassword = vi.fn()
vi.mock('../lib/supabase', () => ({ supabase: { auth: { signInWithPassword } } }))

const { LoginPage } = await import('./LoginPage')

afterEach(cleanup)
beforeEach(() => signInWithPassword.mockReset())

function renderLogin(state?: { from: string }) {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/login', state }]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/trips" element={<p>trips page</p>} />
        <Route path="/profile" element={<p>profile page</p>} />
      </Routes>
    </MemoryRouter>,
  )
  return userEvent.setup()
}

async function submit(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Email'), 'amy@example.com')
  await user.type(screen.getByLabelText('Password'), 'secret-pass')
  await user.click(screen.getByRole('button', { name: 'Log in' }))
}

describe('LoginPage', () => {
  it('goes to the trips page after a successful login', async () => {
    signInWithPassword.mockResolvedValue({ error: null })
    const user = renderLogin()
    await submit(user)
    expect(await screen.findByText('trips page')).toBeTruthy()
    expect(signInWithPassword).toHaveBeenCalledWith({ email: 'amy@example.com', password: 'secret-pass' })
  })

  it('returns to the page the visitor originally wanted', async () => {
    signInWithPassword.mockResolvedValue({ error: null })
    const user = renderLogin({ from: '/profile' })
    await submit(user)
    expect(await screen.findByText('profile page')).toBeTruthy()
  })

  it('shows one generic message for any failed login', async () => {
    signInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials' } })
    const user = renderLogin()
    await submit(user)
    expect((await screen.findByRole('alert')).textContent).toBe('Wrong email or password.')
  })

  it('asks for confirmation when the email is not confirmed', async () => {
    signInWithPassword.mockResolvedValue({ error: { message: 'Email not confirmed' } })
    const user = renderLogin()
    await submit(user)
    expect((await screen.findByRole('alert')).textContent).toBe('Please confirm your email first.')
  })

  it('validates before calling the server', async () => {
    const user = renderLogin()
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Enter a valid email address')).toBeTruthy()
    expect(signInWithPassword).not.toHaveBeenCalled()
  })
})
