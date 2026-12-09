import { expect, test } from '@playwright/test'
import { fillTripForm, newUser, signUp, uniqueLabel } from './helpers'

test.beforeEach(async ({ page }) => {
  // Never call the real map services from tests: answer the place search ourselves and skip map tiles.
  await page.route('https://nominatim.openstreetmap.org/**', (route) =>
    route.fulfill({
      json: [{ lat: '-0.717', lon: '36.431', display_name: 'Naivasha, Nakuru, Kenya' }],
      headers: { 'access-control-allow-origin': '*' },
    }),
  )
  await page.route('https://tile.openstreetmap.org/**', (route) => route.abort())
  await signUp(page, newUser())
})

test('a stop found on the map gets a pin on the trip page, and keeps it after an edit', async ({ page }) => {
  await page.goto('/trips/new')
  await fillTripForm(page, { name: uniqueLabel('Mapped'), location: 'Kenya', stops: [{ name: 'Naivasha' }, { name: 'Somewhere else' }] })
  await page.getByRole('button', { name: 'Find stop 1 on the map' }).click()
  await expect(page.getByText('Found: Naivasha, Nakuru, Kenya').first()).toBeVisible()
  await page.getByRole('button', { name: 'Save trip' }).click()
  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/)

  await expect(page.getByRole('region', { name: 'Map of the stops' })).toBeVisible()
  await expect(page.locator('.stop-pin')).toHaveCount(1)
  await expect(page.getByText('1 stop is not on the map yet.')).toBeVisible()

  await page.getByRole('link', { name: 'Edit' }).click()
  await expect(page.getByRole('button', { name: 'Unpin stop 1' })).toBeVisible()
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/)
  await expect(page.locator('.stop-pin')).toHaveCount(1)
})

test('a trip with no pinned stops shows no map', async ({ page }) => {
  await page.goto('/trips/new')
  await fillTripForm(page, { name: uniqueLabel('Unmapped'), location: 'Kenya', stops: [{ name: 'Anywhere' }] })
  await page.getByRole('button', { name: 'Save trip' }).click()
  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('region', { name: 'Map of the stops' })).toHaveCount(0)
})
