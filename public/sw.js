// WanderTrove service worker: lets the app itself open without a connection.
// It stores the app's own files only. Trip data is kept separately by the app (see src/lib/queryClient.ts),
// and nothing from Supabase or the map services is ever stored here.

const CACHE = 'wandertrove-app-v1'

self.addEventListener('install', (event) => {
  // Save the app's entry page straight away, so it can open offline even after a single visit.
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(['/index.html', '/manifest.webmanifest', '/favicon.svg']))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name)
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  // Opening or reloading any page: use the network, fall back to the saved app when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE)
        try {
          const fresh = await fetch(request)
          if (fresh.ok) {
            await cache.put('/index.html', fresh.clone())
          }
          return fresh
        } catch {
          return (await cache.match('/index.html')) ?? Response.error()
        }
      })(),
    )
    return
  }

  // The app's own files. Built files have a unique name per version, so a saved copy is always right.
  const isAsset = url.pathname.startsWith('/assets/')
  const isStatic = /\.(svg|png|webmanifest)$/.test(url.pathname)
  if (!isAsset && !isStatic) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      const saved = await cache.match(request)
      if (saved && isAsset) return saved
      try {
        const fresh = await fetch(request)
        if (fresh.ok) {
          await cache.put(request, fresh.clone())
          if (isAsset) await trim(cache)
        }
        return fresh
      } catch {
        return saved ?? Response.error()
      }
    })(),
  )
})

// Each release adds a few files with new names. Keep the newest ones and let the oldest go.
const MAX_ASSETS = 40
async function trim(cache) {
  const assets = (await cache.keys()).filter((key) => new URL(key.url).pathname.startsWith('/assets/'))
  for (const key of assets.slice(0, Math.max(0, assets.length - MAX_ASSETS))) await cache.delete(key)
}
