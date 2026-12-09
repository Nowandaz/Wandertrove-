import { expect, test } from '@playwright/test'
import { logIn, logOut, newUser, signUp } from './helpers'

test('logged-out visitors are sent to the login page', async ({ page }) => {
  await page.goto('/trips')
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/profile')
  await expect(page).toHaveURL(/\/login$/)
})

test('sign up, log out, log back in', async ({ page }) => {
  const user = newUser()
  await signUp(page, user)
  await expect(page.getByRole('heading', { name: 'My trips' })).toBeVisible()
  await logOut(page)

  await logIn(page, user)
  await expect(page).toHaveURL(/\/trips$/)
})

test('the page you wanted is restored after logging in', async ({ page }) => {
  const user = newUser()
  await signUp(page, user)
  await logOut(page)
  await page.goto('/profile')
  await expect(page).toHaveURL(/\/login$/)
  await logIn(page, user)
  await expect(page).toHaveURL(/\/profile$/)
})

test('wrong password shows one generic message', async ({ page }) => {
  const user = newUser()
  await signUp(page, user)
  await logOut(page)
  await logIn(page, { email: user.email, password: 'not-the-password' })
  await expect(page.getByRole('alert')).toHaveText('Wrong email or password.')
  await expect(page).toHaveURL(/\/login$/)
})

test('an unknown email gets the same message as a wrong password', async ({ page }) => {
  await logIn(page, { email: newUser().email, password: 'whatever-it-is' })
  await expect(page.getByRole('alert')).toHaveText('Wrong email or password.')
})

test('sign-up checks the form and refuses a taken username', async ({ page, browser }) => {
  const first = newUser('first')
  await signUp(page, first)

  const context = await browser.newContext()
  const other = await context.newPage()
  const second = { ...newUser('second'), username: first.username }
  await other.goto('/signup')
  await other.getByLabel('Name', { exact: true }).fill(second.name)
  await other.getByLabel('Username', { exact: true }).fill(second.username)
  await other.getByLabel('Email', { exact: true }).fill(second.email)
  await other.getByLabel('Password', { exact: true }).fill(second.password)
  await other.getByRole('button', { name: 'Sign up' }).click()
  await expect(other.getByText('That username is taken')).toBeVisible()
  await expect(other).toHaveURL(/\/signup$/)

  await other.getByLabel('Username', { exact: true }).fill('no')
  await other.getByRole('button', { name: 'Sign up' }).click()
  await expect(other.getByText(/3-30 characters/)).toBeVisible()
  await context.close()
})
