// Электронды формулярдың қызмет-жұмысшысы (service worker).
// Бетті және кітапханаларды кэштейді, сондықтан қосымша желі нашар болса да тез ашылады.
// Деректер (API) ешқашан кэштелмейді — олар әрқашан серверден алынады.
const CACHE = 'formulyar52-v8'
const SHELL = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png', './mektep.webp', './mektep-sm.webp', './kitaphana.svg']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('formulyar52-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.pathname.startsWith('/api/')) return

  // Беттің өзі: алдымен желіден (жаңа нұсқа), желі жоқ болса — кэштен
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((r) => {
          const copy = r.clone()
          caches.open(CACHE).then((c) => c.put('./', copy))
          return r
        })
        .catch(() => caches.match('./')),
    )
    return
  }

  // Кітапханалар (CDN), қаріптер, белгішелер: кэштен, болмаса желіден алып сақтау
  const cdn = /(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com)$/.test(url.hostname)
  if (cdn || url.origin === location.origin) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((r) => {
            if (r.ok || r.type === 'opaque') {
              const copy = r.clone()
              caches.open(CACHE).then((c) => c.put(req, copy))
            }
            return r
          }),
      ),
    )
  }
})
