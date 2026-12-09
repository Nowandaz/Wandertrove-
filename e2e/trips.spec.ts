import { expect, test } from '@playwright/test'
import { createTrip, fillTripForm, newUser, signUp, stopNames, uniqueLabel } from './helpers'

test.beforeEach(async ({ page }) => {
  await signUp(page, newUser())
})

test('create a trip with stops and see it in the list', async ({ page }) => {
  const name = uniqueLabel('Laikipia loop')
  await createTrip(page, {
    name,
    location: 'Nanyuki',
    notes: 'Take the long way round',
    stops: [{ name: 'Naivasha', type: 'food' }, { name: 'Nyahururu', type: 'fuel' }, { name: 'Nanyuki', type: 'sleep' }],
  })
  await expect(page.getByRole('heading', { name })).toBeVisible()
  await expect(page.getByText('Take the long way round')).toBeVisible()
  expect(await stopNames(page)).toEqual(['Naivasha', 'Nyahururu', 'Nanyuki'])

  await page.getByRole('link', { name: /My trips/ }).first().click()
  await expect(page.getByRole('link', { name: new RegExp(name) })).toBeVisible()
})

test('stops can be reordered before saving', async ({ page }) => {
  await createTrip(page, {
    name: uniqueLabel('Reorder'),
    location: 'Nairobi',
    stops: [{ name: 'A' }, { name: 'B' }, { name: 'C' }],
  })
  expect(await stopNames(page)).toEqual(['A', 'B', 'C'])

  await page.goto('/trips/new')
  await fillTripForm(page, { name: uniqueLabel('Reorder 2'), location: 'Nairobi', stops: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] })
  await page.getByRole('button', { name: 'Move stop 3 up' }).click()
  await page.getByRole('button', { name: 'Save trip' }).click()
  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/)
  expect(await stopNames(page)).toEqual(['A', 'C', 'B'])
})

test('a trip cannot end before it starts', async ({ page }) => {
  await page.goto('/trips/new')
  await fillTripForm(page, { name: uniqueLabel('Backwards'), location: 'Nairobi', start: '2027-02-10', end: '2027-02-01' })
  await page.getByRole('button', { name: 'Save trip' }).click()
  await expect(page.getByText('End date cannot be before the start date')).toBeVisible()
  await expect(page).toHaveURL(/\/trips\/new$/)
})

test('a stop needs a name', async ({ page }) => {
  await page.goto('/trips/new')
  await fillTripForm(page, { name: uniqueLabel('Nameless stop'), location: 'Nairobi' })
  await page.getByRole('button', { name: 'Add stop' }).click()
  await page.getByRole('button', { name: 'Save trip' }).click()
  await expect(page.getByText('Name this stop')).toBeVisible()
})

test('edit a trip: rename it, drop a stop, add another', async ({ page }) => {
  const name = uniqueLabel('Before')
  await createTrip(page, { name, location: 'Nairobi', stops: [{ name: 'One' }, { name: 'Two' }, { name: 'Three' }] })

  await page.getByRole('link', { name: 'Edit' }).click()
  await expect(page.getByLabel('Trip name')).toHaveValue(name)
  const renamed = uniqueLabel('After')
  await page.getByLabel('Trip name').fill(renamed)
  await page.getByLabel('Location', { exact: true }).fill('Mombasa')
  await page.getByRole('button', { name: 'Remove stop 1' }).click()
  await page.getByRole('button', { name: 'Add stop' }).click()
  await page.getByLabel('Stop 3 name').fill('Four')
  await page.getByRole('button', { name: 'Save changes' }).click()

  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('heading', { name: renamed })).toBeVisible()
  await expect(page.getByText('Mombasa')).toBeVisible()
  expect(await stopNames(page)).toEqual(['Two', 'Three', 'Four'])
})

test('delete a trip, with a confirmation step', async ({ page }) => {
  const name = uniqueLabel('Doomed')
  await createTrip(page, { name, location: 'Nairobi', stops: [{ name: 'X' }] })

  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('heading', { name })).toBeVisible()

  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Yes, delete' }).click()
  await expect(page).toHaveURL(/\/trips$/)
  await expect(page.getByText(/No trips yet/)).toBeVisible()
})
