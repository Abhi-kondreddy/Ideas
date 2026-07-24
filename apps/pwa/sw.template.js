/* PWA service worker template (not active yet).
 * Keep auth/sync APIs network-first or excluded from cache.
 */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Example fetch strategy:
// - Cache-first for static assets
// - Network-first for API calls
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Never cache Netlify function responses.
  if (url.pathname.startsWith("/.netlify/functions/")) {
    return;
  }
});
