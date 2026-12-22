// Қосымшаның манифесі: атауы әр мектептің баптауларынан алынады
const tableOf = (env) => (/^[a-z][a-z0-9_]{0,39}$/.test(env.FORMULYAR_TABLE || '') ? env.FORMULYAR_TABLE : 'formulyar_docs')

export async function onRequest({ env }) {
  const T = tableOf(env)
  let school = T === 'formulyar_docs' ? '№52 Б.Аралбаев атындағы орта мектеп кітапханасы' : 'Мектеп кітапханасы'
  let prefix = T === 'formulyar_docs' ? '52' : ''
  try {
    const row = await env.DB.prepare(`SELECT data FROM ${T} WHERE col = 'settings' AND id = 'main'`).first()
    const s = row && row.data ? JSON.parse(row.data) : {}
    if (s.school) school = s.school
    if (s.prefix) prefix = s.prefix
  } catch (e) {}
  const app = /^\d+$/.test(prefix) ? 'Формуляр ' + prefix : 'Формуляр'
  const icons = [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ]
  const body = {
    name: 'Электронды формуляр — ' + school,
    short_name: app,
    description: school + ': электронды формуляр',
    lang: 'kk',
    id: '/formulyar/',
    start_url: '/formulyar/',
    scope: '/formulyar/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#1747a6',
    theme_color: '#1747a6',
    icons,
    shortcuts: [
      { name: 'Беру / қайтару', url: '/formulyar/#issue', icons: [icons[0]] },
      { name: 'Оқырмандар', url: '/formulyar/#readers', icons: [icons[0]] },
    ],
  }
  return new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/manifest+json; charset=utf-8', 'cache-control': 'no-cache' },
  })
}
