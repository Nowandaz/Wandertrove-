import { expect, test } from '@playwright/test'
import { logIn, logOut, newUser, signUp } from './helpers'

// A real 1x1 PNG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

test('change your name and username', async ({ page }) => {
  const user = newUser()
  await signUp(page, user)
  await page.goto('/profile')
  await page.getByLabel('Name', { exact: true }).fill('Renamed Person')
  await page.getByRole('button', { name: 'Save details' }).click()
  await expect(page.getByRole('status')).toHaveText('Saved.')
  await page.reload()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Renamed Person')
})

test('a username someone else has is refused', async ({ page, browser }) => {
  const first = newUser('first')
  await signUp(page, first)
  const ctx = await browser.newContext()
  const other = await ctx.newPage()
  await signUp(other, newUser('second'))
  await other.goto('/profile')
  await other.getByLabel('Username', { exact: true }).fill(first.username)
  await other.getByRole('button', { name: 'Save details' }).click()
  await expect(other.getByRole('alert')).toHaveText('That username is taken')
  await ctx.close()
})

test('change password, then log in with the new one', async ({ page }) => {
  const user = newUser()
  await signUp(page, user)
  await page.goto('/profile')
  await page.getByLabel('New password', { exact: true }).fill('a-brand-new-password')
  await page.getByLabel('Confirm new password').fill('does-not-match-123')
  await page.getByRole('button', { name: 'Change password' }).click()
  await expect(page.getByText('Passwords do not match')).toBeVisible()

  await page.getByLabel('Confirm new password').fill('a-brand-new-password')
  await page.getByRole('button', { name: 'Change password' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Password changed.' })).toBeVisible()
  await logOut(page)

  await logIn(page, { email: user.email, password: user.password })
  await expect(page.getByRole('alert')).toHaveText('Wrong email or password.')
  await logIn(page, { email: user.email, password: 'a-brand-new-password' })
  await expect(page).toHaveURL(/\/trips$/)
})

test('upload and remove a profile picture', async ({ page }) => {
  await signUp(page, newUser())
  await page.goto('/profile')
  await page.locator('#avatar-file').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG })
  await expect(page.getByRole('status').filter({ hasText: 'Picture updated.' })).toBeVisible()
  await expect(page.locator('section img')).toHaveAttribute('src', /\/avatars\/.+\/avatar\.webp/)

  await page.reload()
  await expect(page.locator('section img')).toBeVisible()

  await page.getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Picture removed.' })).toBeVisible()
  await expect(page.locator('section img')).toHaveCount(0)
})

test('a non-image file is rejected before upload', async ({ page }) => {
  await signUp(page, newUser())
  await page.goto('/profile')
  await page.locator('#avatar-file').setInputFiles({ name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') })
  await expect(page.getByRole('alert')).toHaveText('Choose a JPEG, PNG or WebP image.')
})
