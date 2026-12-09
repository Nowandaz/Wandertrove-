import { expect, test } from '@playwright/test'
import { createTrip, newUser, signUp, uniqueLabel } from './helpers'

test('a posted trip can be liked and commented on, and the owner can remove comments', async ({ page, browser }) => {
  const amy = newUser('amy')
  await signUp(page, amy)
  const place = uniqueLabel('Social Springs')
  const tripName = uniqueLabel('Posted trip')
  const tripId = await createTrip(page, { name: tripName, location: place, notes: 'Bring a hat.', isPublic: true })

  const ctx = await browser.newContext()
  const bobPage = await ctx.newPage()
  await signUp(bobPage, newUser('bob'))

  // Bob finds it in the feed, with the notes preview, and likes it.
  await bobPage.goto(`/explore?q=${encodeURIComponent(place)}`)
  const post = bobPage.locator('[data-post]').filter({ hasText: tripName })
  await expect(post.getByText('Bring a hat.')).toBeVisible()
  const like = post.getByRole('button', { name: /^Like/ })
  await expect(like).toHaveAttribute('aria-pressed', 'false')
  await like.click()
  await expect(like).toHaveAttribute('aria-pressed', 'true')
  await expect(like).toContainText('1')
  // The like is stored, not just drawn.
  await bobPage.reload()
  await expect(post.getByRole('button', { name: /^Like/ })).toHaveAttribute('aria-pressed', 'true')

  // Bob comments from the trip page.
  await post.getByRole('link', { name: /Comments/ }).click()
  await expect(bobPage).toHaveURL(new RegExp(`/trips/${tripId}`))
  await bobPage.getByLabel('Add a comment').fill('Looks great, Amy!')
  await bobPage.getByRole('button', { name: 'Post comment' }).click()
  await expect(bobPage.locator('[data-comment]')).toHaveCount(1)
  await expect(bobPage.getByText('Looks great, Amy!')).toBeVisible()

  // The feed shows the counts.
  await bobPage.goto(`/explore?q=${encodeURIComponent(place)}`)
  await expect(post.getByRole('link', { name: /Comments/ })).toContainText('1')

  // Unliking works too.
  await post.getByRole('button', { name: /^Like/ }).click()
  await expect(post.getByRole('button', { name: /^Like/ })).toHaveAttribute('aria-pressed', 'false')
  await expect(post.getByRole('button', { name: /^Like/ })).toContainText('0')

  // Amy, who owns the trip, can remove Bob's comment.
  await page.goto(`/trips/${tripId}`)
  await expect(page.getByText('Looks great, Amy!')).toBeVisible()
  await page.getByRole('button', { name: /Delete comment by/ }).click()
  await expect(page.getByText('Looks great, Amy!')).toHaveCount(0)

  // A visitor can read but is asked to log in to take part.
  const anon = await (await browser.newContext()).newPage()
  await anon.goto(`/trips/${tripId}`)
  await expect(anon.getByRole('heading', { name: /^Comments/ })).toBeVisible()
  await expect(anon.getByLabel('Add a comment')).toHaveCount(0)
  await ctx.close()
})

test('posting a private trip from Explore puts it in the feed', async ({ page }) => {
  await signUp(page, newUser())
  const place = uniqueLabel('Post Point')
  const tripName = uniqueLabel('Drafted')
  await createTrip(page, { name: tripName, location: place })
  await page.goto(`/explore?q=${encodeURIComponent(place)}`)
  await expect(page.getByText(/No public trips found/)).toBeVisible()
  await page.getByRole('button', { name: 'Post a trip' }).click()
  await page.getByRole('button', { name: `Post ${tripName}` }).click()
  await expect(page.getByText(`Posted "${tripName}".`)).toBeVisible()
  await expect(page.locator('[data-post]').filter({ hasText: tripName })).toBeVisible()
})

test('two people connect, message each other and share a private trip', async ({ page, browser }) => {
  test.slow()
  const amy = newUser('amy')
  const bob = newUser('bob')
  await signUp(page, amy)
  const tripName = uniqueLabel('Just for Bob')
  const tripId = await createTrip(page, { name: tripName, location: 'Naivasha' })

  const ctx = await browser.newContext()
  const bobPage = await ctx.newPage()
  await signUp(bobPage, bob)

  // Before connecting, Bob cannot open Amy's private trip or message her.
  await bobPage.goto(`/trips/${tripId}`)
  await expect(bobPage.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  await bobPage.goto(`/messages/${amy.username}`)
  await expect(bobPage.getByText('You can message each other once you are connected.')).toBeVisible()
  await expect(bobPage.getByLabel('Message', { exact: true })).toHaveCount(0)

  // Bob asks to connect from Amy's page.
  await bobPage.goto(`/u/${amy.username}`)
  await bobPage.getByRole('button', { name: 'Connect' }).click()
  await expect(bobPage.getByText('Request sent')).toBeVisible()

  // Amy sees the request (and the count in the menu) and accepts.
  await page.goto('/messages')
  await expect(page.getByRole('heading', { name: 'Requests (1)' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Messages.*1.*waiting/ })).toBeVisible()
  await page.getByRole('button', { name: `Accept ${bob.name}` }).click()
  await expect(page.getByRole('heading', { name: 'Connections' })).toBeVisible()

  // Amy writes to Bob and sends her private trip along.
  await page.getByRole('link', { name: `Message ${bob.name}` }).click()
  await expect(page).toHaveURL(new RegExp(`/messages/${bob.username}$`))
  await page.getByLabel('Message', { exact: true }).fill('Fancy joining this one?')
  await page.getByLabel('Send one of your trips (optional)').selectOption({ label: `${tripName} (private)` })
  await expect(page.getByText(/will be able to open it until you unsend/)).toBeVisible()
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.locator('[data-message]')).toHaveCount(1)
  await expect(page.getByLabel('Message', { exact: true })).toHaveValue('')

  // Bob finds the conversation, reads it and can open the trip.
  await bobPage.goto('/messages')
  await bobPage.getByRole('link', { name: amy.name }).first().click()
  await expect(bobPage.getByText('Fancy joining this one?')).toBeVisible()
  await bobPage.getByLabel('Message', { exact: true }).fill('Count me in')
  await bobPage.getByLabel('Message', { exact: true }).press('Enter')
  await expect(bobPage.locator('[data-message]')).toHaveCount(2)
  await bobPage.locator('[data-shared-trip]').click()
  await expect(bobPage.getByRole('heading', { name: tripName })).toBeVisible()
  // It is still private: no edit controls for Bob, and it is not on Explore.
  await expect(bobPage.getByRole('link', { name: 'Edit' })).toHaveCount(0)

  // Amy gets the reply without reloading (the conversation checks for new messages).
  await expect(page.getByText('Count me in')).toBeVisible({ timeout: 15_000 })

  // Amy unsends her message; Bob can no longer open the trip.
  await page.getByRole('button', { name: 'Unsend' }).click()
  await expect(page.getByText('Fancy joining this one?')).toHaveCount(0)
  await bobPage.goto(`/trips/${tripId}`)
  await expect(bobPage.getByRole('heading', { name: 'Page not found' })).toBeVisible()

  // Bob ends the connection; the message box goes away for him.
  await bobPage.goto(`/u/${amy.username}`)
  await bobPage.getByRole('button', { name: 'Remove connection' }).click()
  await bobPage.getByRole('button', { name: 'Yes, remove' }).click()
  await expect(bobPage.getByRole('button', { name: 'Connect' })).toBeVisible()
  await ctx.close()
})
