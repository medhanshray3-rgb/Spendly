/*
 * Spendly service worker.
 *
 * It caches only the app shell (HTML, JavaScript, CSS, fonts, icons and the
 * manifest) so the installed app opens while offline. Financial data is never
 * stored here; the app keeps it in IndexedDB. Requests to other origins, such
 * as Supabase, go straight to the network.
 */

const PRECACHE = __PRECACHE__
const CACHE_PREFIX = "spendly-shell-"
const CACHE_NAME = CACHE_PREFIX + __BUILD_ID__

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener("fetch", (event) => {
  const request = event.request
  if (request.method !== "GET") return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Page loads: use the network when it works and keep a fresh copy of the
  // app shell. When offline, serve the cached shell so the router can open
  // the requested screen.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put("/index.html", copy))
              .catch(() => {})
          }
          return response
        })
        .catch(async () => {
          const cached =
            (await caches.match("/index.html")) || (await caches.match("/"))
          return cached || Response.error()
        })
    )
    return
  }

  // Static files: serve from the cache first, then fill the cache from the
  // network.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached
      return fetch(request)
        .then((response) => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone()
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy))
              .catch(() => {})
          }
          return response
        })
        .catch(() => Response.error())
    })
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const target =
    (event.notification.data && event.notification.data.url) ||
    "/app/notifications"

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => {
        for (const client of windows) {
          if ("focus" in client) {
            if ("navigate" in client) {
              client.navigate(target).catch(() => {})
            }
            return client.focus()
          }
        }
        if (self.clients.openWindow) return self.clients.openWindow(target)
        return undefined
      })
  )
})
