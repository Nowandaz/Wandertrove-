import { expect, test } from '@playwright/test'
import { createTrip, logIn, newUser, signUp, uniqueLabel } from './helpers'

test('forgot password: asking for a link never reveals whether the account exists', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('link', { name: 'Forgot your password?' }).click()
  await page.getByLabel('Email', { exact: true }).fill('nobody-at-all@example.com')
  await page.getByRole('button', { name: 'Send reset link' }).click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
})

test('a reset link that is missing or used up is explained', async ({ page }) => {
  await page.goto('/reset-password')
  await expect(page.getByRole('heading', { name: 'This link no longer works' })).toBeVisible()
})

test('delete account: needs the username typed, then the account and its trips are gone', async ({ page, browser }) => {
  const user = newUser()
  await signUp(page, user)
  const id = await createTrip(page, { name: uniqueLabel('Soon gone'), location: 'Nairobi', isPublic: true })

  await page.goto('/profile')
  await page.getByRole('button', { name: 'Delete my account' }).click()
  const confirm = page.getByRole('button', { name: 'Delete everything for good' })
  await expect(confirm).toBeDisabled()
  await page.getByLabel(/Type your username/).fill(user.username)
  await confirm.click()
  await expect(page.getByRole('link', { name: 'Log in' }).first()).toBeVisible()

  await logIn(page, user)
  await expect(page.getByRole('alert')).toHaveText('Wrong email or password.')

  const ctx = await browser.newContext()
  const visitor = await ctx.newPage()
  await visitor.goto(`/trips/${id}`)
  await expect(visitor.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  await ctx.close()
})
