import { expect, test } from '@playwright/test'
import { createTrip, newUser, signUp, uniqueLabel } from './helpers'

test('public trips appear on Explore and can be searched by location', async ({ page, browser }) => {
  const amy = newUser('amy')
  await signUp(page, amy)
  const place = uniqueLabel('Lake Testville')
  const publicName = uniqueLabel('Open trip')
  const privateName = uniqueLabel('Closed trip')
  await createTrip(page, { name: publicName, location: place, isPublic: true })
  await createTrip(page, { name: privateName, location: place })

  const ctx = await browser.newContext()
  const visitor = await ctx.newPage()

  // A visitor who is not logged in can browse and search.
  await visitor.goto('/explore')
  await visitor.getByLabel('Search trips, places and stops').fill(place)
  await visitor.getByRole('button', { name: 'Search' }).click()
  await expect(visitor).toHaveURL(/q=/)
  await expect(visitor.getByRole('link', { name: new RegExp(publicName) })).toBeVisible()
  await expect(visitor.getByRole('link', { name: `@${amy.username}` })).toBeVisible()
  await expect(visitor.getByText(privateName)).toHaveCount(0)

  // Search is case-insensitive and matches part of a name.
  await visitor.getByLabel('Search trips, places and stops').fill(place.toUpperCase().slice(0, 12))
  await visitor.getByRole('button', { name: 'Search' }).click()
  await expect(visitor.getByRole('link', { name: new RegExp(publicName) })).toBeVisible()

  // No match, and wildcards are not special.
  await visitor.getByLabel('Search trips, places and stops').fill('%')
  await visitor.getByRole('button', { name: 'Search' }).click()
  await expect(visitor.getByText(/No public trips found/)).toBeVisible()

  // The search lives in the URL, so a shared link works.
  await visitor.goto(`/explore?q=${encodeURIComponent(place)}`)
  await expect(visitor.getByRole('link', { name: new RegExp(publicName) })).toBeVisible()

  // Opening a result works for a visitor.
  await visitor.getByRole('link', { name: new RegExp(publicName) }).click()
  await expect(visitor.getByRole('heading', { name: publicName })).toBeVisible()
  await ctx.close()
})

test('Explore never lists your own private trips', async ({ page }) => {
  await signUp(page, newUser())
  const place = uniqueLabel('Quiet Cove')
  const privateName = uniqueLabel('Mine only')
  await createTrip(page, { name: privateName, location: place })
  await page.goto(`/explore?q=${encodeURIComponent(place)}`)
  await expect(page.getByText(/No public trips found/)).toBeVisible()
  await expect(page.getByText(privateName)).toHaveCount(0)
})

test('paging: more than ten public trips are split across pages', async ({ page }) => {
  test.slow()
  await signUp(page, newUser())
  const place = uniqueLabel('Paging Plains')
  for (let i = 1; i <= 11; i++) {
    await createTrip(page, { name: `Trip ${String(i).padStart(2, '0')}`, location: place, isPublic: true })
  }
  await page.goto(`/explore?q=${encodeURIComponent(place)}`)
  await expect(page.getByText('Page 1 of 2')).toBeVisible()
  await expect(page.locator('ul li')).toHaveCount(10)
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.getByText('Page 2 of 2')).toBeVisible()
  await expect(page.locator('ul li')).toHaveCount(1)
  await page.getByRole('button', { name: 'Previous' }).click()
  await expect(page.getByText('Page 1 of 2')).toBeVisible()
})
