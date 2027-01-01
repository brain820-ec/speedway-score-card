// Keeps the whole app on the phone so it opens with no signal.
// VERSION is worked out from the app files. Run "node tests/version.mjs --write" after changing any of them.
const VERSION = 'ecdd0d52ce';
const PREFIX = 'speedway-score-card-', CACHE = PREFIX + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/app.js', 'js/rules.js', 'js/lineups.js', 'js/summary.js', 'js/teamlook.js', 'fonts/barlow-latin-400-normal.woff2', 'fonts/barlow-latin-600-normal.woff2', 'fonts/barlow-latin-ext-400-normal.woff2', 'fonts/barlow-latin-ext-600-normal.woff2', 'fonts/barlow-condensed-latin-800-italic.woff2', 'fonts/barlow-condensed-latin-ext-800-italic.woff2', 'icons/logo-180.png', 'icons/logo-192.png', 'icons/logo-512.png', 'icons/logo-maskable-512.png', 'logos/belle-vue.png', 'logos/ipswich.png', 'logos/kings-lynn.png', 'logos/leicester.png', 'logos/northampton.png', 'logos/sheffield.png', 'teams.txt'];

const fill = async () => (await caches.open(CACHE)).addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(fill()); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // Other apps share this web address, so only tidy up this app's own caches.
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
// If something else on this address cleared the cache, put it back.
self.addEventListener('message', (e) => {
  if (e.data === 'check') e.waitUntil(caches.has(CACHE).then((ok) => ok || fill()).catch(() => {}));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/teams.txt')) { e.respondWith(latestTeams(e.request)); return; }
  e.respondWith((async () => {
    const hit = await (await caches.open(CACHE)).match(e.request, { ignoreSearch: true });
    return hit || fetch(e.request);
  })());
});
// Line-ups come from the network when there is a signal, and from the phone when there is not.
async function latestTeams(req) {
  const cache = await caches.open(CACHE);
  try {
    const r = await fetch(req, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error(r.status);
    await cache.put('teams.txt', r.clone());
    return r;
  } catch {
    const old = await cache.match('teams.txt');
    if (!old) return Response.error();
    return new Response(await old.text(), { headers: { 'content-type': 'text/plain; charset=utf-8', 'x-from-cache': '1' } });
  }
}
