/* Cache hors ligne de Programme Dalton (mode avion).
   Page et fichiers de l'app : réseau d'abord (pour recevoir les mises à jour), cache si pas de réseau.
   Polices Google : cache d'abord.
   Règle de sûreté : on renvoie toujours une vraie réponse (jamais de redirection ni de vide), sinon Safari affiche un écran blanc. */
const C = 'dalton-v4';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => Promise.all(CORE.map(u => fetch(u, { cache: 'reload' }).then(r => r.ok && !r.redirected ? c.put(u, r) : null).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
const clean = res => res.redirected ? res.blob().then(b => new Response(b, { status: res.status, statusText: res.statusText, headers: res.headers })) : res;
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); return res; })).catch(() => Response.error()));
    return;
  }
  if (u.origin !== location.origin) return;
  const nav = r.mode === 'navigate';
  e.respondWith((async () => {
    try {
      const res = await fetch(nav ? r.url : r, nav ? { cache: 'no-cache', credentials: 'same-origin' } : undefined);
      const out = await clean(res);
      if (out.ok) { const cp = out.clone(); caches.open(C).then(c => c.put(nav ? (u.pathname.endsWith('/') ? 'index.html' : u.origin + u.pathname) : r, cp)); }
      return out;
    } catch (err) {
      const m = (await caches.match(r, { ignoreSearch: true })) || (nav ? await caches.match('index.html') : null);
      return m || Response.error();
    }
  })());
});
