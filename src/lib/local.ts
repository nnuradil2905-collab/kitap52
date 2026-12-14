// ═══════════════════════════════════════════════════════════════
// Жергілікті режим: Supabase қосылмаған кезде (демо, оқыту, интернетсіз)
// барлық деректер осы құрылғының браузерінде сақталады.
// Сервердегі SQL функцияларының логикасы осында қайталанған.
// ═══════════════════════════════════════════════════════════════
import { AWARDS, BOOKS, GAME_TASKS, MONTHLY, MYSTERY, QUIZZES, QUOTES, XP_RULES } from '../data/seed'

type Row = Record<string, any>
type DB = Record<string, Row[]>
const KEY = 'kitap52-db-v1'
const SESSION = 'kitap52-session'
export const uid = () => crypto.randomUUID()
const now = () => new Date().toISOString()
const today = () => new Date().toISOString().slice(0, 10)

let db: DB | null = null
const chan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('kitap52') : null
const listeners = new Set<() => void>()
chan?.addEventListener('message', () => { db = null; listeners.forEach((f) => f()) })
window.addEventListener('storage', (e) => { if (e.key === KEY) { db = null; listeners.forEach((f) => f()) } })
export function onLocalChange(f: () => void) { listeners.add(f); return () => listeners.delete(f) }

function load(): DB {
  if (db) return db
  const raw = localStorage.getItem(KEY)
  db = raw ? JSON.parse(raw) : null
  if (!db) { db = {}; seed(db) ; save() }
  return db!
}
function save() {
  localStorage.setItem(KEY, JSON.stringify(db))
  chan?.postMessage('change')
  listeners.forEach((f) => f())
}
export const T = (name: string): any[] => { const d = load(); return (d[name] ??= []) }

async function hash(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('kitap52:' + s))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// ───────── Бастапқы толтыру ─────────
function seed(d: DB) {
  d.books = BOOKS.map(([title, author, category, year, age_min, age_max, language, summary]) => ({
    id: uid(), title, author, category, year, pages: null, age_min, age_max, language, summary, cover_url: null, ebook_url: null,
    ebook_format: null, ebook_permitted: false, audio_url: null, video_url: null, isbn: null, archived: false, created_at: now(),
  }))
  const bid = (t: string, a: string) => d.books.find((b) => b.title === t && b.author === a)?.id ?? null
  d.quizzes = QUIZZES.map((q) => ({ id: uid(), title: q.title, book_id: bid(q.book, q.author), world: q.world, level: q.level, questions: q.questions, pass_percent: 60 }))
  d.game_tasks = GAME_TASKS.map((g) => ({ id: uid(), ...g, hint: g.hint ?? null }))
  const y = new Date().getFullYear()
  d.monthly_books = MONTHLY.map((m) => {
    const book_id = bid(m.book, m.author)
    return { year: y, month: m.month, book_id, plan: m.plan, tasks: m.tasks, author_info: m.authorInfo, video_url: null, summary: null,
      quiz_id: d.quizzes.find((q) => q.book_id === book_id)?.id ?? null }
  })
  d.mystery_books = MYSTERY.map((m) => ({ id: uid(), book_id: bid(m.book, m.author), hints: m.hints, active: true }))
  d.awards = AWARDS.map((a) => ({ ...a }))
  d.quotes = QUOTES.map(([body, author]) => ({ id: uid(), body, author }))
  d.settings = [{ key: 'school', value: { name: '№52 Б.Аралбаев атындағы орта мектеп', logo: null, theme: 'default', loan_days: 14 } }, { key: 'tv', value: { slide_seconds: 12 } }]
  for (const t of ['classes', 'profiles', 'auth_users', 'book_copies', 'loans', 'reservations', 'shelf', 'readings', 'diary', 'reviews', 'quiz_attempts',
    'xp_events', 'user_awards', 'certificates', 'news', 'events', 'assignments', 'recommendations', 'notifications', 'battle_rooms', 'battle_players',
    'battle_answers', 'audit_log', 'files', 'app_secrets']) d[t] = []
  d.news.push({ id: uid(), title: 'KITAP 52 платформасы іске қосылды!', body: 'Мектебіміздің SMART кітапханасы енді онлайн. Жеке кабинетке кіріп, кітап сөреңді жина, Зерекпен сөйлес және білім ағашыңды өсір!', image_url: null, published_at: now() })
  d.__pending_accounts = [{ login: 'admin', password: 'admin52', full_name: 'Жүйе Әкімшісі', role: 'admin' }]
}

export async function ensureBootstrap() {
  const d = load()
  const pend = d.__pending_accounts as any[] | undefined
  if (pend?.length) {
    delete d.__pending_accounts
    for (const p of pend) await createUserLocal(p)
    save()
  }
}

// ───────── Аутентификация ─────────
export function sessionUserId(): string | null { return localStorage.getItem(SESSION) }
export async function signInLocal(login: string, password: string) {
  await ensureBootstrap()
  const u = T('auth_users').find((x) => x.login === login.trim().toLowerCase())
  if (!u || u.pass_hash !== (await hash(password))) throw new Error('Логин немесе құпиясөз қате')
  const p = T('profiles').find((x) => x.id === u.id)
  if (!p?.active) throw new Error('Есептік жазба бұғатталған')
  localStorage.setItem(SESSION, u.id)
  log(u.id, 'sign_in', {})
  save()
}
export function signOutLocal() { localStorage.removeItem(SESSION); listeners.forEach((f) => f()) }
export async function createUserLocal(u: { login: string; password: string; full_name: string; role: string; grade?: number; letter?: string; email?: string; public_consent?: boolean; is_demo?: boolean }) {
  const login = String(u.login).trim().toLowerCase()
  if (!login || !u.password) throw new Error('Логин мен құпиясөз қажет')
  if (T('auth_users').some((x) => x.login === login)) throw new Error('Бұл логин бос емес: ' + login)
  const id = uid()
  T('auth_users').push({ id, login, pass_hash: await hash(String(u.password)) })
  let class_id: string | null = null
  if (u.grade && u.letter) {
    let c = T('classes').find((x) => x.grade === Number(u.grade) && x.letter === u.letter)
    if (!c) { c = { id: uid(), grade: Number(u.grade), letter: u.letter, academic_year: academicYear(), teacher_id: null, is_demo: !!u.is_demo }; T('classes').push(c) }
    class_id = c.id
  }
  T('profiles').push({ id, login, full_name: u.full_name, role: u.role || 'student', class_id, avatar: '🦉', xp: 0,
    reader_card_no: 'K52-' + String(T('profiles').length + 1).padStart(5, '0'), daily_goal_pages: 20, public_consent: !!u.public_consent,
    email: u.email ?? null, active: true, is_demo: !!u.is_demo, created_at: now() })
  save()
  return id
}
export async function resetPasswordLocal(userId: string, password: string) {
  const u = T('auth_users').find((x) => x.id === userId); if (!u) throw new Error('Табылмады')
  u.pass_hash = await hash(password); log(me(), 'reset_password', { target: userId }); save()
}
export async function changeOwnPasswordLocal(oldP: string, newP: string) {
  const u = T('auth_users').find((x) => x.id === me()); if (!u) throw new Error('Жүйеге кіріңіз')
  if (u.pass_hash !== (await hash(oldP))) throw new Error('Ескі құпиясөз қате')
  u.pass_hash = await hash(newP); save()
}
// ───────── Оқушының өзі тіркелуі (жергілікті режим) ─────────
export function registrationState() {
  const reg = T('settings').find((x) => x.key === 'registration')?.value ?? { enabled: true }
  let sec = T('app_secrets').find((x) => x.key === 'registration_code')
  if (!sec) { sec = { key: 'registration_code', value: Math.random().toString(36).slice(2, 8).toUpperCase() }; T('app_secrets').push(sec); save() }
  return { enabled: !!reg.enabled, code: String(sec.value) }
}
export function selfRegisterClasses() {
  if (!registrationState().enabled) throw new Error('Өзі тіркелу қазір өшірулі. Кітапханашыға хабарласыңыз.')
  return T('classes').filter((c) => !String(c.academic_year).includes('түлек'))
    .sort((a, b) => a.grade - b.grade || a.letter.localeCompare(b.letter)).map((c) => ({ id: c.id, name: `${c.grade} «${c.letter}»` }))
}
export async function selfRegisterLocal(r: { code: string; full_name: string; class_id: string; login: string; password: string }) {
  const st = registrationState()
  if (!st.enabled) throw new Error('Өзі тіркелу қазір өшірулі. Кітапханашыға хабарласыңыз.')
  if (r.code.trim().toUpperCase() !== st.code.toUpperCase()) throw new Error('Тіркеу коды қате. Кодты сынып жетекшіңнен немесе кітапханашыдан сұра.')
  const login = r.login.trim().toLowerCase()
  if (!/^[a-z0-9._-]{3,32}$/.test(login)) throw new Error('Логин 3–32 таңба: тек латын әріптері, сандар, . _ -')
  if (r.password.length < 6) throw new Error('Құпиясөз кемінде 6 таңба болсын')
  const name = r.full_name.trim().replace(/\s+/g, ' ')
  if (name.split(' ').length < 2) throw new Error('Тегің мен атыңды толық жаз (мысалы: Сейітова Аружан)')
  const c = T('classes').find((x) => x.id === r.class_id); if (!c) throw new Error('Сыныпты тізімнен таңда')
  const id = await createUserLocal({ login, password: r.password, full_name: name, role: 'student', grade: c.grade, letter: c.letter })
  T('audit_log').push({ id: uid(), user_id: id, action: 'self_register', details: { login }, created_at: now() }); save()
}
export function academicYear() { const d = new Date(); const y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1; return `${y}-${y + 1}` }

// ───────── Жалпы кесте операциялары ─────────
export type ListOpts = { eq?: Row; in?: [string, any[]]; order?: [string, boolean]; limit?: number }
export function list(table: string, o: ListOpts = {}) {
  let rows = T(table).filter((r) => !o.eq || Object.entries(o.eq).every(([k, v]) => r[k] === v))
  if (o.in) rows = rows.filter((r) => o.in![1].includes(r[o.in![0]]))
  if (o.order) { const [k, asc] = o.order; rows = [...rows].sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (asc ? 1 : -1)) }
  if (o.limit) rows = rows.slice(0, o.limit)
  return structuredClone(rows)
}
export function insert(table: string, rows: Row | Row[]) {
  const arr = (Array.isArray(rows) ? rows : [rows]).map((r) => ({ id: r.id ?? uid(), created_at: now(), ...r }))
  T(table).push(...arr); save(); return arr
}
export function update(table: string, match: Row, patch: Row) {
  const rows = T(table).filter((r) => Object.entries(match).every(([k, v]) => r[k] === v))
  rows.forEach((r) => Object.assign(r, patch)); save(); return rows
}
export function upsert(table: string, row: Row, keys: string[]) {
  const ex = T(table).find((r) => keys.every((k) => r[k] === row[k]))
  if (ex) Object.assign(ex, row); else T(table).push({ ...row }); save()
}
export function remove(table: string, match: Row) {
  const d = load(); d[table] = T(table).filter((r) => !Object.entries(match).every(([k, v]) => r[k] === v)); save()
}

// ───────── Файлдар (IndexedDB) ─────────
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => { const r = indexedDB.open('kitap52-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
}
export async function putFile(file: Blob): Promise<string> {
  const key = uid(); const d = await idb()
  await new Promise((res, rej) => { const tx = d.transaction('f', 'readwrite'); tx.objectStore('f').put(file, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error) })
  return 'idb://' + key
}
const urlCache = new Map<string, string>()
export async function resolveFile(url: string): Promise<string> {
  if (!url.startsWith('idb://')) return url
  if (urlCache.has(url)) return urlCache.get(url)!
  const d = await idb()
  const blob: Blob = await new Promise((res, rej) => { const r = d.transaction('f').objectStore('f').get(url.slice(6)); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
  if (!blob) throw new Error('Файл табылмады')
  const u = URL.createObjectURL(blob); urlCache.set(url, u); return u
}

// ───────── Көмекші ─────────
const me = () => sessionUserId()
const prof = (id: string | null) => T('profiles').find((p) => p.id === id)
const role = () => prof(me())?.role as string | undefined
const isStaff = () => ['admin', 'librarian'].includes(role() ?? '')
const isTeacherOf = (student: string) => { const s = prof(student); const c = T('classes').find((c) => c.id === s?.class_id); return !!c && c.teacher_id === me() }
function log(user: string | null, action: string, details: Row) { T('audit_log').push({ id: uid(), user_id: user, action, details, created_at: now() }) }
function notify(user: string, title: string, body: string) { T('notifications').push({ id: uid(), user_id: user, title, body, read: false, created_at: now() }) }
export function publicName(p: Row) {
  if (!p) return 'Оқырман'
  const parts = String(p.full_name).split(' ')
  return p.public_consent ? `${parts[1] ?? parts[0]} ${parts[0]?.[0] ?? ''}.` : `Оқырман №${String(p.reader_card_no ?? p.login).slice(-4)}`
}
const className = (cid: string | null, q = true) => { const c = T('classes').find((x) => x.id === cid); return c ? (q ? `${c.grade} «${c.letter}»` : `${c.grade}${c.letter}`) : '' }

function grantXp(u: string, kind: string, ref: string) {
  if (T('xp_events').some((e) => e.user_id === u && e.kind === kind && e.ref === ref)) return 0
  const points = XP_RULES[kind]?.points ?? 0
  T('xp_events').push({ id: uid(), user_id: u, kind, ref, points, created_at: now() })
  const p = prof(u); if (p) p.xp += points
  checkAwards(u)
  return points
}
function checkAwards(u: string) {
  const cnt: Record<string, number> = {
    books: T('readings').filter((r) => r.user_id === u).length,
    xp: prof(u)?.xp ?? 0,
    reviews: T('reviews').filter((r) => r.user_id === u && r.status === 'approved').length,
    quizzes: new Set(T('quiz_attempts').filter((a) => a.user_id === u && a.passed).map((a) => a.quiz_id)).size,
    diary: new Set(T('diary').filter((x) => x.user_id === u).map((x) => x.day)).size,
    battle_wins: T('xp_events').filter((e) => e.user_id === u && e.kind === 'battle_win').length,
    monthly: T('xp_events').filter((e) => e.user_id === u && e.kind === 'monthly').length,
    categories: new Set(T('readings').filter((r) => r.user_id === u).map((r) => T('books').find((b) => b.id === r.book_id)?.category)).size,
  }
  for (const a of T('awards')) {
    if ((cnt[a.rule.type] ?? 0) >= a.rule.min && !T('user_awards').some((x) => x.user_id === u && x.award_code === a.code)) {
      T('user_awards').push({ user_id: u, award_code: a.code, created_at: now() })
      notify(u, 'Жаңа марапат: ' + a.title, a.description)
    }
  }
  const y = String(new Date().getFullYear())
  if (T('xp_events').filter((e) => e.user_id === u && e.kind === 'monthly' && String(e.ref).startsWith(y + '-')).length >= 12
    && !T('certificates').some((c) => c.user_id === u && c.kind === '12x12-' + y)) {
    T('certificates').push({ id: uid(), user_id: u, title: '«12 ай — 12 кітап» жобасын толық аяқтағаны үшін', kind: '12x12-' + y, code: uid().slice(0, 10).toUpperCase(), issued_at: now() })
    notify(u, 'Сертификат берілді!', '«12 ай — 12 кітап» сертификаты жеке кабинетіңізде.')
  }
}
const need = (c: boolean, msg = 'Рұқсат жоқ') => { if (!c) throw new Error(msg) }

// ───────── RPC (серверлік функциялардың көшірмесі) ─────────
export const rpcs: Record<string, (a: any) => any> = {
  list_quizzes: () => T('quizzes').map((q) => ({ id: q.id, title: q.title, book_id: q.book_id, world: q.world, level: q.level, count: q.questions.length })),
  get_quiz: ({ qid }) => { const q = T('quizzes').find((x) => x.id === qid); return q && { ...q, questions: q.questions.map((x: Row) => ({ q: x.q, options: x.options })) } },
  submit_quiz: ({ qid, answers }) => {
    const u = me(); need(!!u, 'Жүйеге кіріңіз')
    const qz = T('quizzes').find((x) => x.id === qid); need(!!qz, 'Тест табылмады')
    const correct = qz.questions.map((q: Row) => q.answer)
    const score = correct.filter((c: number, i: number) => answers[i] === c).length
    const total = correct.length, passed = score * 100 >= qz.pass_percent * total
    T('quiz_attempts').push({ id: uid(), quiz_id: qid, user_id: u, score, total, passed, answers, created_at: now() })
    let xp = grantXp(u!, 'quiz_join', qid)
    if (passed) {
      xp += grantXp(u!, 'quiz_pass', qid)
      if (qz.book_id) {
        if (!T('readings').some((r) => r.user_id === u && r.book_id === qz.book_id)) T('readings').push({ id: uid(), user_id: u, book_id: qz.book_id, method: 'quiz', created_at: now() })
        upsert('shelf', { user_id: u, book_id: qz.book_id, status: 'read', progress: 100, favorite: T('shelf').find((s) => s.user_id === u && s.book_id === qz.book_id)?.favorite ?? false, bookmarks: T('shelf').find((s) => s.user_id === u && s.book_id === qz.book_id)?.bookmarks ?? [], updated_at: now() }, ['user_id', 'book_id'])
        const m = T('monthly_books').find((m) => m.book_id === qz.book_id && m.year === new Date().getFullYear())
        if (m) xp += grantXp(u!, 'monthly', `${m.year}-${m.month}`)
      }
    }
    checkAwards(u!); save()
    return { score, total, passed, xp, correct, explain: qz.questions.map((q: Row) => q.explain ?? null) }
  },
  confirm_reading: ({ target, book }) => {
    need(isStaff() || isTeacherOf(target))
    if (!T('readings').some((r) => r.user_id === target && r.book_id === book)) T('readings').push({ id: uid(), user_id: target, book_id: book, method: 'staff', confirmed_by: me(), created_at: now() })
    upsert('shelf', { user_id: target, book_id: book, status: 'read', progress: 100, favorite: false, bookmarks: [], updated_at: now() }, ['user_id', 'book_id'])
    checkAwards(target); log(me(), 'confirm_reading', { target, book }); save()
  },
  grant_xp: ({ target, kind, ref }) => { need(isStaff() || isTeacherOf(target)); const p = grantXp(target, kind, ref); log(me(), 'grant_xp', { target, kind, ref }); save(); return p },
  add_diary: ({ book, pages, note }) => {
    const u = me(); need(!!u, 'Жүйеге кіріңіз')
    T('diary').push({ id: uid(), user_id: u, book_id: book, day: today(), pages: Math.max(0, pages | 0), note, teacher_comment: null, created_at: now() })
    const p = grantXp(u!, 'diary', today()); save(); return p
  },
  moderate_review: ({ rid, approve }) => {
    need(isStaff()); const r = T('reviews').find((x) => x.id === rid); need(!!r, 'Табылмады')
    r.status = approve ? 'approved' : 'rejected'; if (approve) grantXp(r.user_id, 'review', r.book_id); save()
  },
  issue_loan: ({ student, inventory, days = 14 }) => {
    need(isStaff())
    const c = T('book_copies').find((x) => x.inventory_no === inventory); need(!!c, 'Инвентарлық нөмір табылмады: ' + inventory)
    need(c.status !== 'loaned', 'Бұл дана қазір берілген')
    const due = new Date(Date.now() + days * 864e5).toISOString()
    const id = uid()
    T('loans').push({ id, copy_id: c.id, book_id: c.book_id, user_id: student, issued_by: me(), issued_at: now(), due_at: due, returned_at: null, extended_count: 0 })
    c.status = 'loaned'
    T('reservations').filter((r) => r.book_id === c.book_id && r.user_id === student && r.status === 'active').forEach((r) => (r.status = 'fulfilled'))
    const sh = T('shelf').find((s) => s.user_id === student && s.book_id === c.book_id)
    if (sh) { if (sh.status !== 'read') sh.status = 'reading' } else T('shelf').push({ user_id: student, book_id: c.book_id, status: 'reading', favorite: false, progress: 0, bookmarks: [], updated_at: now() })
    notify(student, 'Кітап берілді', 'Қайтару мерзімі: ' + new Date(due).toLocaleDateString('kk-KZ'))
    log(me(), 'issue_loan', { student, inventory }); save(); return id
  },
  return_loan: ({ inventory }) => {
    need(isStaff())
    const c = T('book_copies').find((x) => x.inventory_no === inventory); need(!!c, 'Инвентарлық нөмір табылмады')
    T('loans').filter((l) => l.copy_id === c.id && !l.returned_at).forEach((l) => (l.returned_at = now()))
    c.status = 'available'; log(me(), 'return_loan', { inventory }); save()
  },
  extend_loan: ({ lid, days = 7 }) => {
    need(isStaff()); const l = T('loans').find((x) => x.id === lid && !x.returned_at); need(!!l, 'Табылмады')
    l.due_at = new Date(new Date(l.due_at).getTime() + days * 864e5).toISOString(); l.extended_count++; save()
  },
  reserve_book: ({ book }) => {
    const u = me(); need(!!u, 'Брондау үшін жүйеге кіріңіз')
    need(!T('reservations').some((r) => r.book_id === book && r.user_id === u && r.status === 'active'), 'Бұл кітап сізге бронданған')
    need(T('reservations').filter((r) => r.user_id === u && r.status === 'active').length < 3, 'Бір мезгілде 3 кітаптан артық брондауға болмайды')
    T('reservations').push({ id: uid(), book_id: book, user_id: u, status: 'active', created_at: now() }); save()
  },
  cancel_reservation: ({ rid }) => { const r = T('reservations').find((x) => x.id === rid); if (r && (r.user_id === me() || isStaff())) r.status = 'cancelled'; save() },
  public_stats: () => {
    const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0)
    const real = T('profiles').filter((p) => p.role === 'student' && p.active && !p.is_demo)
    const xpMonth = new Map<string, number>()
    T('xp_events').filter((e) => new Date(e.created_at) >= month).forEach((e) => xpMonth.set(e.user_id, (xpMonth.get(e.user_id) ?? 0) + e.points))
    const topU = [...xpMonth.entries()].map(([id, x]) => ({ p: prof(id), x })).filter((o) => o.p?.role === 'student' && !o.p.is_demo).sort((a, b) => b.x - a.x)[0]
    const byClass = new Map<string, number>()
    for (const [id, x] of xpMonth) { const p = prof(id); const c = T('classes').find((c) => c.id === p?.class_id); if (c && !c.is_demo) byClass.set(c.id, (byClass.get(c.id) ?? 0) + x) }
    const topC = [...byClass.entries()].sort((a, b) => b[1] - a[1])[0]
    const bc = new Map<string, number>(); T('readings').forEach((r) => bc.set(r.book_id, (bc.get(r.book_id) ?? 0) + 1))
    const topB = [...bc.entries()].sort((a, b) => b[1] - a[1])[0]
    const t = today()
    const active = new Set([...T('diary').filter((d) => d.day === t).map((d) => d.user_id), ...T('quiz_attempts').filter((a) => a.created_at.slice(0, 10) === t).map((a) => a.user_id), ...T('shelf').filter((s) => (s.updated_at ?? '').slice(0, 10) === t).map((s) => s.user_id)])
    return {
      books: T('books').filter((b) => !b.archived).length,
      copies: T('book_copies').filter((c) => !c.is_demo && c.status !== 'written_off').length,
      readers: real.length, reads: T('readings').filter((r) => !r.is_demo).length, active_today: active.size,
      new_books: T('books').filter((b) => !b.archived && Date.now() - new Date(b.created_at).getTime() < 30 * 864e5).length,
      top_reader: topU ? `${publicName(topU.p)} · ${className(topU.p.class_id, false)}` : null,
      top_class: topC ? className(topC[0]) : null,
      top_book: topB ? T('books').find((b) => b.id === topB[0])?.title ?? null : null,
    }
  },
  leaderboard: ({ lim = 20 } = {}) => T('profiles').filter((p) => p.role === 'student' && p.active).sort((a, b) => b.xp - a.xp).slice(0, lim)
    .map((p) => ({ name: publicName(p), class: className(p.class_id, false), xp: p.xp, books: T('readings').filter((r) => r.user_id === p.id).length, avatar: p.avatar })),
  weekly_leaders: ({ lim = 10 } = {}) => {
    const m = new Map<string, number>()
    T('xp_events').filter((e) => Date.now() - new Date(e.created_at).getTime() < 7 * 864e5).forEach((e) => m.set(e.user_id, (m.get(e.user_id) ?? 0) + e.points))
    return [...m.entries()].map(([id, points]) => ({ p: prof(id), points })).filter((o) => o.p?.role === 'student' && o.p.active).sort((a, b) => b.points - a.points).slice(0, lim)
      .map((o) => ({ name: publicName(o.p), class: className(o.p.class_id, false), points: o.points, avatar: o.p.avatar }))
  },
  class_leaderboard: () => T('classes').map((c) => {
    const st = T('profiles').filter((p) => p.class_id === c.id && p.role === 'student' && p.active)
    return { class: `${c.grade} «${c.letter}»`, grade: c.grade, xp: st.reduce((s, p) => s + p.xp, 0), books: T('readings').filter((r) => st.some((s) => s.id === r.user_id)).length, students: st.length }
  }).sort((a, b) => b.xp - a.xp),
  forest: () => T('profiles').filter((p) => p.role === 'student' && p.active).map((p) => {
    const c = T('classes').find((c) => c.id === p.class_id)
    return { id: p.id, name: publicName(p), class_id: p.class_id, class: c ? `${c.grade} «${c.letter}»` : '', grade: c?.grade ?? null,
      books: T('readings').filter((r) => r.user_id === p.id).length,
      awards: T('user_awards').filter((u) => u.user_id === p.id).map((u) => T('awards').find((a) => a.code === u.award_code)).filter(Boolean).map((a) => ({ title: a.title, icon: a.icon })),
      is_me: p.id === me() }
  }),
  book_ratings: () => T('books').map((b) => {
    const rv = T('reviews').filter((r) => r.book_id === b.id && r.status === 'approved')
    return { book_id: b.id, rating: rv.length ? Math.round((rv.reduce((s, r) => s + r.rating, 0) / rv.length) * 10) / 10 : null, reviews: rv.length, reads: T('readings').filter((r) => r.book_id === b.id).length }
  }),
  // ───── Book Battle ─────
  battle_create: ({ t, m, secs, qs }) => {
    need(['admin', 'librarian', 'teacher'].includes(role() ?? ''), 'Ойын бөлмесін тек мұғалім немесе кітапханашы ашады')
    let pin: string; do { pin = String(Math.floor(Math.random() * 1e6)).padStart(6, '0') } while (T('battle_rooms').some((r) => r.pin === pin && r.status !== 'finished'))
    const r = { id: uid(), pin, host_id: me(), title: t, mode: m, seconds_per_q: secs, questions: qs, status: 'lobby', current_index: -1, question_started_at: null, created_at: now() }
    T('battle_rooms').push(r); save(); return r
  },
  battle_state: ({ p }) => {
    const r = T('battle_rooms').find((x) => x.pin === p); if (!r) return null
    const q = r.current_index >= 0 && ['question', 'reveal'].includes(r.status) ? r.questions[r.current_index] : null
    return { id: r.id, title: r.title, mode: r.mode, status: r.status, index: r.current_index, total: r.questions.length, seconds: r.seconds_per_q, started_at: r.question_started_at,
      question: q && { q: q.q, options: q.options, answer: r.status === 'reveal' ? q.answer : undefined },
      players: T('battle_players').filter((x) => x.room_id === r.id).sort((a, b) => b.score - a.score).map((x) => ({ id: x.id, nickname: x.nickname, team: x.team, score: x.score })) }
  },
  battle_join: ({ p, nick, team }) => {
    const r = T('battle_rooms').find((x) => x.pin === p && x.status !== 'finished'); need(!!r, 'Мұндай PIN-кодты бөлме табылмады')
    need(String(nick).trim().length >= 2, 'Атыңызды жазыңыз')
    const pl = { id: uid(), room_id: r.id, user_id: me(), nickname: String(nick).trim().slice(0, 24), team: team ?? null, score: 0, token: uid() }
    T('battle_players').push(pl); save(); return { player_id: pl.id, token: pl.token, room_id: r.id }
  },
  battle_answer: ({ pid, tok, ans }) => {
    const pl = T('battle_players').find((x) => x.id === pid && x.token === tok); need(!!pl, 'Ойыншы табылмады')
    const r = T('battle_rooms').find((x) => x.id === pl.room_id); need(r.status === 'question', 'Жауап қабылдау уақыты аяқталды')
    const el = (Date.now() - new Date(r.question_started_at).getTime()) / 1000; need(el <= r.seconds_per_q + 1, 'Уақыт бітті')
    need(!T('battle_answers').some((a) => a.player_id === pid && a.q_index === r.current_index), 'Сіз бұл сұраққа жауап бердіңіз')
    const ok = ans === r.questions[r.current_index].answer
    const pts = ok ? 500 + Math.max(0, Math.round(500 * (1 - el / r.seconds_per_q))) : 0
    T('battle_answers').push({ room_id: r.id, player_id: pid, q_index: r.current_index, answer: ans, correct: ok, points: pts, created_at: now() })
    pl.score += pts; save(); return { received: true }
  },
  battle_control: ({ rid, action }) => {
    const r = T('battle_rooms').find((x) => x.id === rid); need(r && (r.host_id === me() || isStaff()), 'Тек бөлме иесі басқарады')
    if (action === 'next') {
      if (r.current_index + 1 >= r.questions.length) action = 'finish'
      else { r.status = 'question'; r.current_index++; r.question_started_at = now() }
    } else if (action === 'reveal') r.status = 'reveal'
    if (action === 'finish') {
      r.status = 'finished'
      const pls = T('battle_players').filter((x) => x.room_id === rid)
      const w = pls.filter((x) => x.user_id).sort((a, b) => b.score - a.score)[0]
      if (w && w.score > 0 && pls.length >= 2) grantXp(w.user_id, 'battle_win', rid)
      pls.filter((x) => x.user_id).forEach((x) => grantXp(x.user_id, 'quiz_join', 'battle-' + rid))
    }
    save()
  },
  battle_answers_count: ({ rid, idx }) => T('battle_answers').filter((a) => a.room_id === rid && a.q_index === idx).length,
  rollover_year: ({ new_year }) => {
    need(role() === 'admin', 'Тек әкімші')
    const grads = T('classes').filter((c) => c.grade === 11).map((c) => c.id)
    T('profiles').filter((p) => grads.includes(p.class_id)).forEach((p) => (p.active = false))
    T('classes').forEach((c) => { if (c.grade < 11) { c.grade++; c.academic_year = new_year } else c.academic_year = new_year + ' (түлек)' })
    log(me(), 'rollover_year', { year: new_year }); save()
  },
}

// ───────── Демо деректер (нақты статистикадан бөлек, is_demo белгісімен) ─────────
const DEMO_NAMES = ['Әлиев Айбек', 'Серікова Аружан', 'Нұрланов Ерасыл', 'Қайратқызы Томирис', 'Бекова Айша', 'Маратов Нұрсұлтан', 'Ержанова Дана', 'Асқаров Алихан', 'Төлегенова Інжу', 'Сапаров Әділет', 'Жақсыбекова Мөлдір', 'Оспанов Темірлан']
export async function addDemoData() {
  need(role() === 'admin', 'Тек әкімші')
  const classes = [[3, 'Ә'], [5, 'А'], [7, 'Б'], [9, 'А'], [11, 'В']]
  const pass = 'demo123'
  await createUserLocal({ login: 'kitaphana', password: 'kitap52', full_name: 'Демо Кітапханашы', role: 'librarian', is_demo: true }).catch(() => {})
  const tId = await createUserLocal({ login: 'mugalim', password: 'mugalim52', full_name: 'Демо Мұғалім', role: 'teacher', is_demo: true }).catch(() => null)
  let i = 0
  for (const [g, l] of classes) for (let k = 0; k < 2; k++) {
    const login = i === 0 ? 'oqushi' : `demo${i}`
    const id = await createUserLocal({ login, password: i === 0 ? 'oqushi52' : pass, full_name: DEMO_NAMES[i % DEMO_NAMES.length], role: 'student', grade: g as number, letter: l as string, public_consent: true, is_demo: true }).catch(() => null)
    i++
    if (!id) continue
    const books = T('books'); const n = Math.floor(Math.random() * 12)
    for (let b = 0; b < n; b++) {
      const bk = books[Math.floor(Math.random() * books.length)]
      if (!T('readings').some((r) => r.user_id === id && r.book_id === bk.id)) T('readings').push({ id: uid(), user_id: id, book_id: bk.id, method: 'staff', is_demo: true, created_at: now() })
      T('xp_events').push({ id: uid(), user_id: id, kind: 'quiz_pass', ref: 'demo-' + bk.id, points: 100, is_demo: true, created_at: now() })
      prof(id)!.xp += 100
    }
    checkAwards(id)
  }
  if (tId) { const c = T('classes').find((c) => c.grade === 5 && c.letter === 'А'); if (c) c.teacher_id = tId }
  T('books').slice(0, 60).forEach((b, k) => { for (let n = 1; n <= 2; n++) T('book_copies').push({ id: uid(), book_id: b.id, inventory_no: `DEMO-${String(k + 1).padStart(3, '0')}-${n}`, status: 'available', is_demo: true, created_at: now() }) })
  T('events').push({ id: uid(), title: 'Кітап апталығы', description: 'Мектеп кітапханасында ашық есік күні және буктрейлер байқауы', place: 'Кітапхана', kind: 'event', starts_at: new Date(Date.now() + 7 * 864e5).toISOString(), ends_at: null, created_at: now(), is_demo: true })
  log(me(), 'add_demo', {}); save()
}
export function removeDemoData() {
  need(role() === 'admin', 'Тек әкімші')
  const d = load()
  const demoUsers = new Set(T('profiles').filter((p) => p.is_demo).map((p) => p.id))
  const demoClasses = new Set(T('classes').filter((c) => c.is_demo).map((c) => c.id))
  const demoCopies = new Set(T('book_copies').filter((c) => c.is_demo).map((c) => c.id))
  for (const t of Object.keys(d)) if (Array.isArray(d[t])) d[t] = d[t].filter((r: Row) => !r.is_demo && !demoUsers.has(r.user_id) && !(t === 'auth_users' && demoUsers.has(r.id)) && !(t === 'classes' && demoClasses.has(r.id)) && !demoCopies.has(r.copy_id))
  log(me(), 'remove_demo', {}); save()
}
export function exportAll() { return JSON.stringify({ ...load(), auth_users: undefined }, null, 1) }
export function importAll(json: string) { const data = JSON.parse(json); const cur = load(); db = { ...data, auth_users: cur.auth_users }; save() }
export function resetAll() { localStorage.removeItem(KEY); localStorage.removeItem(SESSION); db = null; load() }
