// Электронды формуляр API — Cloudflare Pages Functions + D1
// Қажетті баптаулар (Cloudflare Pages → Settings):
//   D1 binding:  DB  → sinama-db (кесте: formulyar_docs)
//   Secret:      FORMULYAR_PASSWORD  — кітапханашының құпиясөзі
//   Variable:    FORMULYAR_LOGIN     — логин (әдепкі: kitaphana)
//   Variable:    FORMULYAR_TABLE     — мектептің кестесі (әдепкі: formulyar_docs, яғни №52 мектеп).
//                                     Басқа мектепке басқа атау беріледі, мысалы formulyar_docs_2.
//   Variable:    FORMULYAR_ONLY=1    — сайттың түбірі /formulyar/ бетіне бағытталады

const COLS = new Set(['readers', 'books', 'loans', 'settings'])
const enc = new TextEncoder()
const DAY = 864e5

// Мектептің кестесі: әр мектептің деректері бөлек кестеде
const tableOf = (env) => (/^[a-z][a-z0-9_]{0,39}$/.test(env.FORMULYAR_TABLE || '') ? env.FORMULYAR_TABLE : 'formulyar_docs')
const ready = new Set()
async function ensureTable(env, T) {
  if (ready.has(T)) return
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS ${T} (col TEXT NOT NULL, id TEXT NOT NULL, data TEXT, updated INTEGER NOT NULL, PRIMARY KEY (col, id))`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS ${T}_upd ON ${T}(updated)`),
  ])
  ready.add(T)
}

// Қорғаныс: уақыт белгісі болашақта тұрған жазбаларды (мысалы, қате импорттан кейін)
// қазіргі уақытқа түзетеді. Мазмұнына (data) тимейді, тек updated өзгереді.
// Әр кестеге минутына ең көбі бір рет орындалады; әдетте бірде-бір жолға тимейді.
const futureChecked = new Map()
async function fixFuture(env, T, now) {
  if (now - (futureChecked.get(T) || 0) < 60e3) return
  futureChecked.set(T, now)
  await env.DB.prepare(`UPDATE ${T} SET updated = ?1 WHERE updated > ?2`).bind(now, now + 60e3).run()
}

// Мектептің атауы мен суреті (кіру бетіне де керек, сондықтан құпиясөзсіз беріледі)
async function schoolInfo(env, T) {
  const main = T === 'formulyar_docs'
  const info = {
    school: env.FORMULYAR_SCHOOL || (main ? '№52 Б.Аралбаев атындағы орта мектеп кітапханасы' : 'Мектеп кітапханасы'),
    short: main ? '№52 мектеп кітапханасы' : 'Мектеп кітапханасы',
    prefix: main ? '52' : 'F',
    photo: main ? 'mektep.webp' : 'kitaphana.svg', // басқа мектептерге әдепкі сурет — кітап сөрелері
    only: env.FORMULYAR_ONLY === '1',
  }
  const row = await env.DB.prepare(`SELECT data FROM ${T} WHERE col = 'settings' AND id = 'main'`).first()
  const s = row && row.data ? JSON.parse(row.data) : {}
  for (const k of ['school', 'short', 'prefix']) if (s[k]) info[k] = s[k]
  if (s.photo === '') info.photo = null
  else if (s.photo) info.photo = s.photo
  return info
}

const json = (o, status = 200, headers = {}) =>
  new Response(JSON.stringify(o), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  })

const b64u = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

async function sign(env, payload) {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode('formulyar52:' + env.FORMULYAR_PASSWORD),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return b64u(await crypto.subtle.sign('HMAC', key, enc.encode(payload)))
}

function same(a, b) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

async function makeToken(env, user) {
  const p = `${user}.${Date.now() + 30 * DAY}`
  return p + '.' + (await sign(env, p))
}

async function checkToken(env, t) {
  if (!t) return null
  const parts = t.split('.')
  if (parts.length !== 3) return null
  const [user, exp, sig] = parts
  if (!(+exp > Date.now())) return null
  return same(await sign(env, `${user}.${exp}`), sig) ? user : null
}

const getCookie = (req) => {
  const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)f52=([^;]+)/)
  return m ? decodeURIComponent(m[1]) : null
}
const setCookie = (v, maxAge) =>
  `f52=${encodeURIComponent(v)}; Path=/api/formulyar; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`

export async function onRequest({ request, env, params }) {
  const path = [].concat(params.path || []).join('/')
  const method = request.method

  const missing = []
  if (!env.DB) missing.push('DB (D1 binding)')
  if (!env.FORMULYAR_PASSWORD) missing.push('FORMULYAR_PASSWORD (secret)')
  if (missing.length) return json({ error: 'setup', missing }, 503)
  const T = tableOf(env)
  await ensureTable(env, T)

  if (path === 'info' && method === 'GET') return json(await schoolInfo(env, T))

  // Басқа сайттардан жіберілген сұрауларды қабылдамау
  if (method !== 'GET' && request.headers.get('x-f52') !== '1') return json({ error: 'forbidden' }, 403)

  if (path === 'login' && method === 'POST') {
    const body = await request.json().catch(() => ({}))
    const login = String(env.FORMULYAR_LOGIN || 'kitaphana').toLowerCase()
    const okUser = same(String(body.login || '').trim().toLowerCase(), login)
    const okPass = same(String(body.password || ''), String(env.FORMULYAR_PASSWORD))
    if (!(okUser && okPass)) {
      await new Promise((r) => setTimeout(r, 800))
      return json({ error: 'Логин немесе құпиясөз қате' }, 401)
    }
    const token = await makeToken(env, login.replace(/[^a-z0-9_-]/g, '') || 'user')
    return json({ ok: true, user: login }, 200, { 'set-cookie': setCookie(token, 30 * 86400) })
  }

  if (path === 'logout' && method === 'POST') return json({ ok: true }, 200, { 'set-cookie': setCookie('', 0) })

  const user = await checkToken(env, getCookie(request))
  if (!user) return json({ error: 'auth' }, 401)

  if (path === 'me' && method === 'GET') return json({ user })

  if (path === 'data' && method === 'GET') {
    const since = Math.max(0, parseInt(new URL(request.url).searchParams.get('since')) || 0)
    const now = Date.now()
    await fixFuture(env, T, now)
    const { results } = await env.DB.prepare(
      `SELECT col, id, data, updated FROM ${T} WHERE updated > ?1` + (since ? '' : ' AND data IS NOT NULL'),
    )
      .bind(since)
      .all()
    return json({
      now,
      rows: results.map((r) => ({ col: r.col, id: r.id, data: r.data == null ? null : JSON.parse(r.data) })),
    })
  }

  if (path === 'write' && method === 'POST') {
    const body = await request.json().catch(() => null)
    const ops = Array.isArray(body?.ops) ? body.ops : null
    if (!ops || !ops.length || ops.length > 200) return json({ error: 'bad request' }, 400)
    const now = Date.now()
    const stmts = []
    for (const o of ops) {
      if (!COLS.has(o.col) || typeof o.id !== 'string' || !/^[\w-]{1,64}$/.test(o.id)) return json({ error: 'bad id' }, 400)
      if (o.op === 'put') {
        const s = JSON.stringify(o.data ?? {})
        if (s.length > (o.col === 'settings' ? 600000 : 50000)) return json({ error: 'too large' }, 413)
        stmts.push(
          env.DB.prepare(`INSERT OR REPLACE INTO ${T} (col, id, data, updated) VALUES (?1, ?2, ?3, ?4)`).bind(
            o.col,
            o.id,
            s,
            now,
          ),
        )
      } else if (o.op === 'del') {
        // Басқа құрылғылар білуі үшін жазба «өшірілді» деп белгіленеді
        stmts.push(
          env.DB.prepare(`INSERT OR REPLACE INTO ${T} (col, id, data, updated) VALUES (?1, ?2, NULL, ?3)`).bind(
            o.col,
            o.id,
            now,
          ),
        )
      } else return json({ error: 'bad op' }, 400)
    }
    await env.DB.batch(stmts)
    return json({ ok: true, now })
  }

  return json({ error: 'not found' }, 404)
}
