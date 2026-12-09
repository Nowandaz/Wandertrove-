import { expect, test } from '@playwright/test'

// Runs on desktop and on a phone-sized screen.
test('home and explore load, and nothing scrolls sideways', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /trip planner/i })).toBeVisible()
  await page.goto('/explore')
  await expect(page.getByRole('heading', { name: 'Explore trips' })).toBeVisible()

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})

test('unknown pages show a not-found page', async ({ page }) => {
  await page.goto('/this/does/not/exist')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
})
