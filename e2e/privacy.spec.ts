import { expect, test } from '@playwright/test'
import { accessToken, apiHeaders, createTrip, newUser, REST, signUp, tripIdFromUrl, uniqueLabel } from './helpers'

test('private trips stay private; public trips are read-only for others', async ({ page, browser }) => {
  const name = uniqueLabel('Secret plans')
  const amy = newUser('amy')
  await signUp(page, amy)
  const tripId = await createTrip(page, { name, location: uniqueLabel('Hidden bay'), stops: [{ name: 'Cove' }] })

  const bobContext = await browser.newContext()
  const bob = await bobContext.newPage()
  await signUp(bob, newUser('bob'))
  const anonContext = await browser.newContext()
  const anon = await anonContext.newPage()

  // 1. Private: nobody else can open it, edit it, or find it.
  for (const visitor of [bob, anon]) {
    await visitor.goto(`/trips/${tripId}`)
    await expect(visitor.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  }
  await bob.goto(`/trips/${tripId}/edit`)
  await expect(bob.getByRole('heading', { name: 'Page not found' })).toBeVisible()

  // 2. Even calling the API directly, Bob cannot read, change or delete it.
  const token = await accessToken(bob)
  const headers = apiHeaders(token)
  const read = await bob.request.get(`${REST()}/trips?id=eq.${tripId}`, { headers })
  expect(await read.json()).toEqual([])
  const patch = await bob.request.patch(`${REST()}/trips?id=eq.${tripId}`, { headers, data: { name: 'hacked' } })
  expect(await patch.json()).toEqual([])
  const del = await bob.request.delete(`${REST()}/trips?id=eq.${tripId}`, { headers })
  expect(await del.json()).toEqual([])
  const stops = await bob.request.post(`${REST()}/stop_points`, { headers, data: { trip_id: tripId, position: 9, name: 'planted', type: 'food' } })
  expect(stops.ok()).toBe(false)

  // 3. Amy publishes it.
  await page.goto(`/trips/${tripId}`)
  await page.getByLabel(/^Public/).check()
  await expect(page.getByText('Public', { exact: true })).toBeVisible()

  // 4. Now everyone can see it, but nobody but Amy gets the owner buttons.
  for (const visitor of [bob, anon]) {
    await visitor.goto(`/trips/${tripId}`)
    await expect(visitor.getByRole('heading', { name })).toBeVisible()
    await expect(visitor.getByText(`by @${amy.username}`)).toBeVisible()
    await expect(visitor.getByRole('link', { name: 'Edit' })).toHaveCount(0)
    await expect(visitor.getByRole('button', { name: 'Delete' })).toHaveCount(0)
  }
  const patchPublic = await bob.request.patch(`${REST()}/trips?id=eq.${tripId}`, { headers, data: { name: 'hacked' } })
  expect(await patchPublic.json()).toEqual([])

  // 5. Amy makes it private again and it disappears for others.
  await page.getByLabel(/^Public/).uncheck()
  await expect(page.getByText('Public', { exact: true })).toHaveCount(0)
  await anon.goto(`/trips/${tripId}`)
  await expect(anon.getByRole('heading', { name: 'Page not found' })).toBeVisible()

  await bobContext.close()
  await anonContext.close()
})

test('another user cannot open the edit page by URL', async ({ page, browser }) => {
  await signUp(page, newUser())
  await createTrip(page, { name: uniqueLabel('Mine'), location: 'Nairobi', isPublic: true })
  const id = tripIdFromUrl(page)

  const ctx = await browser.newContext()
  const other = await ctx.newPage()
  await signUp(other, newUser())
  await other.goto(`/trips/${id}/edit`)
  await expect(other.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  await ctx.close()
})
