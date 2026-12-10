/* Cache hors ligne de Programme Dalton (mode avion).
   Page et fichiers de l'app : réseau d'abord (pour recevoir les mises à jour), mais au bout de 2,5 s sans réponse on ouvre la version en cache
   (réseau faible à la salle) ; le téléchargement continue en fond et met le cache à jour pour la prochaine ouverture.
   Polices Google : cache d'abord.
   Règle de sûreté : on renvoie toujours une vraie réponse (jamais de redirection ni de vide), sinon Safari affiche un écran blanc. */
const C = 'dalton-v5';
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
  const key = nav ? (u.pathname.endsWith('/') ? 'index.html' : u.origin + u.pathname) : r;
  const net = (async () => {
    const res = await fetch(nav ? r.url : r, nav ? { cache: 'no-cache', credentials: 'same-origin' } : undefined);
    const out = await clean(res);
    if (out.ok) { const cp = out.clone(); await caches.open(C).then(c => c.put(key, cp)); }
    return out;
  })();
  const cached = async () => (await caches.match(r, { ignoreSearch: true })) || (nav ? await caches.match(key) || await caches.match('index.html') : null);
  e.waitUntil(net.catch(() => null));
  e.respondWith((async () => {
    const slow = new Promise(ok => setTimeout(ok, 2500, 'slow'));
    try {
      const first = await Promise.race([net, slow]);
      if (first !== 'slow') return first;
      const m = await cached();
      return m || await net;
    } catch (err) {
      return (await cached()) || Response.error();
    }
  })());
});
