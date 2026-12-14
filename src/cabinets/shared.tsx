import { Html5Qrcode } from 'html5-qrcode'
import { Camera, Download, FileSpreadsheet, Plus, Printer, Trash2, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Field, Modal } from '../components/ui'
import { admin, db, type NewUser } from '../lib/api'
import { useAction, useApp } from '../lib/store'
import { ROLE_LABEL, type Certificate, type Profile, type QuizQ, type Role } from '../lib/types'
import { esc, exportXlsx, fmtDate, printHtml, qrDataUrl, readXlsx, reportHtml, templateXlsx } from '../lib/util'

// ───────── Камерамен QR сканерлеу ─────────
export function Scanner({ onScan, label = 'Сканерлеу' }: { onScan: (text: string) => void; label?: string }) {
  const [on, setOn] = useState(false)
  const id = useMemo(() => 'qr-' + Math.random().toString(36).slice(2), [])
  const ref = useRef<Html5Qrcode | null>(null)
  useEffect(() => {
    if (!on) return
    const s = new Html5Qrcode(id); ref.current = s
    s.start({ facingMode: 'environment' }, { fps: 10, qrbox: 220 }, (t) => { onScan(t); s.stop().catch(() => {}); setOn(false) }, () => {})
      .catch((e) => { alert('Камераны ашу мүмкін емес: ' + e); setOn(false) })
    return () => { s.isScanning && s.stop().catch(() => {}) }
  }, [on]) // eslint-disable-line
  return (
    <div>
      <button type="button" className="btn-ghost" onClick={() => setOn(!on)}><Camera size={16} />{on ? 'Тоқтату' : label}</button>
      {on && <div id={id} className="mt-2 rounded-2xl overflow-hidden max-w-xs" />}
    </div>
  )
}

/** QR мәтінінен оқушы ID немесе дана нөмірін алу */
export function parseCode(t: string): { user?: string; inventory?: string; book?: string } {
  if (t.startsWith('K52U:')) return { user: t.slice(5) }
  if (t.startsWith('K52C:')) return { inventory: t.slice(5) }
  const m = t.match(/#\/book\/([\w-]+)/); if (m) return { book: m[1] }
  return { inventory: t.trim() }
}

// ───────── Тест құрастырушы ─────────
export function QuizBuilder({ onSaved }: { onSaved?: () => void }) {
  const { books, profile } = useApp()
  const { busy, run } = useAction()
  const [title, setTitle] = useState('')
  const [bookId, setBookId] = useState('')
  const [world, setWorld] = useState('')
  const [qs, setQs] = useState<QuizQ[]>([{ q: '', options: ['', '', '', ''], answer: 0 }])
  const upd = (i: number, p: Partial<QuizQ>) => setQs(qs.map((q, k) => (k === i ? { ...q, ...p } : q)))
  return (
    <form className="space-y-3" onSubmit={(e) => {
      e.preventDefault()
      run(async () => {
        if (qs.some((q) => !q.q.trim() || q.options.some((o) => !o.trim()))) throw new Error('Барлық сұрақ пен нұсқаны толтырыңыз')
        await db.insert('quizzes', { title, book_id: bookId || null, world: world || null, level: 1, questions: qs, pass_percent: 60, created_by: profile?.id })
        setTitle(''); setQs([{ q: '', options: ['', '', '', ''], answer: 0 }]); onSaved?.()
      }, 'Тест сақталды')
    }}>
      <div className="grid sm:grid-cols-3 gap-2">
        <Field label="Тест атауы"><input className="input" required value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Кітап (тесттен өткенде оқылды деп расталады)"><select className="input" value={bookId} onChange={(e) => setBookId(e.target.value)}><option value="">— кітапсыз —</option>{books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</select></Field>
        <Field label="Kitapverse әлемі"><select className="input" value={world} onChange={(e) => setWorld(e.target.value)}><option value="">—</option>{[['fairy', 'Ертегілер патшалығы'], ['orda', 'Алтын Орда'], ['detective', 'Детективтер аралы'], ['poetry', 'Поэзия бағы'], ['history', 'Тарих қаласы'], ['science', 'Ғылым галактикасы'], ['space', 'Ғарыш әлемі'], ['wisdom', 'Даналық тауы']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      </div>
      {qs.map((q, i) => (
        <div key={i} className="rounded-2xl border border-slate-200 dark:border-white/10 p-3">
          <div className="flex gap-2 mb-2"><span className="font-bold pt-2">{i + 1}.</span><input className="input" placeholder="Сұрақ" value={q.q} onChange={(e) => upd(i, { q: e.target.value })} />
            <button type="button" className="btn-ghost !p-2" onClick={() => setQs(qs.filter((_, k) => k !== i))} disabled={qs.length === 1}><Trash2 size={16} /></button></div>
          <div className="grid sm:grid-cols-2 gap-2">{q.options.map((o, k) => (
            <label key={k} className="flex items-center gap-2"><input type="radio" name={'a' + i} checked={q.answer === k} onChange={() => upd(i, { answer: k })} title="Дұрыс жауап" />
              <input className="input !py-2" placeholder={`Нұсқа ${'АӘБВ'[k]}`} value={o} onChange={(e) => upd(i, { options: q.options.map((x, j) => (j === k ? e.target.value : x)) })} /></label>
          ))}</div>
        </div>
      ))}
      <div className="flex gap-2"><button type="button" className="btn-ghost" onClick={() => setQs([...qs, { q: '', options: ['', '', '', ''], answer: 0 }])}><Plus size={16} />Сұрақ қосу</button>
        <button className="btn-primary" disabled={busy}>Тестті сақтау</button></div>
      <p className="text-xs text-slate-500">Радиобатырма — дұрыс жауап. Оқушыға тест жауапсыз жіберіледі, тексеру серверде жүреді.</p>
    </form>
  )
}

// ───────── Пайдаланушыларды тіркеу (бір-бірден және Excel арқылы) ─────────
export function RegisterUsers({ roles, onDone }: { roles: Role[]; onDone?: () => void }) {
  const { busy, run } = useAction()
  const [u, setU] = useState<NewUser>({ login: '', password: '', full_name: '', role: roles[0], grade: 5, letter: 'А', public_consent: false })
  const [results, setResults] = useState<{ login: string; ok: boolean; error?: string }[] | null>(null)
  const gen = () => Math.random().toString(36).slice(2, 8) + Math.floor(Math.random() * 90 + 10)
  async function bulk(f: File) {
    const rows = await readXlsx(f)
    const users: NewUser[] = rows.map((r) => ({
      full_name: String(r['Аты-жөні'] ?? r['ФИО'] ?? '').trim(), login: String(r['Логин'] ?? '').trim().toLowerCase(), password: String(r['Құпиясөз'] ?? '') || gen(),
      role: (Object.entries(ROLE_LABEL).find(([, l]) => l === r['Рөлі'])?.[0] ?? 'student') as string, grade: Number(r['Сынып']) || undefined, letter: String(r['Әріп'] ?? '').trim() || undefined,
      email: String(r['Email'] ?? '').trim() || undefined, public_consent: String(r['Келісім'] ?? '').toLowerCase().startsWith('и'),
    })).filter((x) => x.full_name && x.login).filter((x) => roles.includes(x.role as Role))
    if (!users.length) throw new Error('Файлда жарамды жол табылмады. Үлгі файлды пайдаланыңыз.')
    const res = await admin.createUsers(users)
    setResults(res)
    exportXlsx('kitap52-tirkelgender', { 'Логиндер': users.map((x, i) => ({ 'Аты-жөні': x.full_name, 'Логин': x.login, 'Құпиясөз': x.password, 'Сынып': x.grade ? `${x.grade}${x.letter ?? ''}` : '', 'Нәтиже': res[i]?.ok ? 'Тіркелді' : res[i]?.error })) })
    onDone?.()
  }
  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <form className="card" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await admin.createUsers([u]); if (!r[0].ok) throw new Error(r[0].error); setU({ ...u, login: '', password: '', full_name: '' }); onDone?.() }, 'Пайдаланушы тіркелді') }}>
        <h3 className="font-bold text-lg mb-3">Бір пайдаланушы</h3>
        <Field label="Аты-жөні (Тегі Аты)"><input className="input" required value={u.full_name} onChange={(e) => setU({ ...u, full_name: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Логин"><input className="input" required pattern="[a-z0-9._@\-]+" title="латын әріптері, сандар, . _ -" value={u.login} onChange={(e) => setU({ ...u, login: e.target.value.toLowerCase() })} /></Field>
          <Field label="Құпиясөз"><div className="flex gap-1"><input className="input" required minLength={6} value={u.password} onChange={(e) => setU({ ...u, password: e.target.value })} /><button type="button" className="btn-ghost !px-2 text-xs" onClick={() => setU({ ...u, password: gen() })}>Генер.</button></div></Field>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Field label="Рөлі"><select className="input" value={u.role} onChange={(e) => setU({ ...u, role: e.target.value })}>{roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></Field>
          {u.role === 'student' && <><Field label="Сынып"><select className="input" value={u.grade} onChange={(e) => setU({ ...u, grade: +e.target.value })}>{Array.from({ length: 11 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></Field>
            <Field label="Әрпі"><input className="input" maxLength={2} value={u.letter} onChange={(e) => setU({ ...u, letter: e.target.value.toUpperCase() })} /></Field></>}
        </div>
        <Field label="Email (міндетті емес)"><input className="input" type="email" value={u.email ?? ''} onChange={(e) => setU({ ...u, email: e.target.value })} /></Field>
        {u.role === 'student' && <label className="flex gap-2 text-sm mb-3"><input type="checkbox" checked={!!u.public_consent} onChange={(e) => setU({ ...u, public_consent: e.target.checked })} />Ата-ана келісімі бар: аты рейтинг пен TV экранында көрсетілуі мүмкін</label>}
        <button className="btn-primary w-full" disabled={busy}>Тіркеу</button>
      </form>
      <div className="card">
        <h3 className="font-bold text-lg mb-3"><FileSpreadsheet className="inline mr-1" size={18} />Excel арқылы жаппай тіркеу</h3>
        <ol className="text-sm list-decimal pl-5 space-y-1 mb-4 text-slate-600 dark:text-slate-300">
          <li>Үлгі файлды жүктеп алыңыз.</li><li>Әр жолға бір пайдаланушы жазыңыз (Құпиясөз бос болса — автоматты жасалады).</li><li>Файлды жүктеңіз — нәтиже мен логин/құпиясөз тізімі Excel болып сақталады.</li>
        </ol>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={() => templateXlsx('kitap52-tirkeu-ulgi.xlsx', ['Аты-жөні', 'Логин', 'Құпиясөз', 'Рөлі', 'Сынып', 'Әріп', 'Email', 'Келісім'], ['Сейітова Аружан', 'aruzhan.5a', '', 'Оқушы', 5, 'А', '', 'иә'])}><Download size={16} />Үлгі файл</button>
          <label className="btn-primary cursor-pointer"><Upload size={16} />Файл жүктеу<input type="file" accept=".xlsx,.xls,.csv" className="hidden" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) run(() => bulk(f), 'Жаппай тіркеу аяқталды'); e.target.value = '' }} /></label>
        </div>
        {results && <div className="mt-4 text-sm max-h-48 overflow-auto">{results.map((r) => <div key={r.login} className={r.ok ? 'text-emerald2-600' : 'text-rose-500'}>{r.ok ? '✓' : '✗'} {r.login} {r.error ?? ''}</div>)}</div>}
      </div>
    </div>
  )
}

// ───────── Пайдаланушылар тізімі (құпиясөз, блок, рөл) ─────────
export function UsersTable({ users, canRole, onChange, extra }: { users: Profile[]; canRole?: boolean; onChange: () => void; extra?: (u: Profile) => React.ReactNode }) {
  const { classes, profile } = useApp()
  const { run } = useAction()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [reset, setReset] = useState<Profile | null>(null)
  const [pw, setPw] = useState('')
  const [card, setCard] = useState<Profile | null>(null)
  const cls = (id: string | null) => { const c = classes.find((c) => c.id === id); return c ? `${c.grade}${c.letter}` : '' }
  const list = users.filter((u) => (!role || u.role === role) && `${u.full_name} ${u.login} ${cls(u.class_id)}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="card overflow-x-auto">
      <div className="flex flex-wrap gap-2 mb-3">
        <input className="input !w-64" placeholder="Іздеу…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input !w-auto" value={role} onChange={(e) => setRole(e.target.value)}><option value="">Барлық рөл</option>{Object.entries(ROLE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <button className="btn-ghost" onClick={() => exportXlsx('kitap52-paidalanushylar', { 'Пайдаланушылар': list.map((u) => ({ 'Аты-жөні': u.full_name, 'Логин': u.login, 'Рөлі': ROLE_LABEL[u.role], 'Сынып': cls(u.class_id), 'Билет': u.reader_card_no, XP: u.xp, 'Белсенді': u.active ? 'иә' : 'жоқ' })) })}><Download size={16} />Excel</button>
        <span className="text-sm text-slate-500 self-center">{list.length} адам</span>
      </div>
      <table className="table"><thead><tr><th>Аты-жөні</th><th>Логин</th><th>Рөлі</th><th>Сынып</th><th>XP</th><th></th></tr></thead>
        <tbody>{list.map((u) => (
          <tr key={u.id} className={u.active ? '' : 'opacity-50'}>
            <td>{u.avatar} {u.full_name}{u.is_demo && <span className="chip ml-1 !text-[10px]">демо</span>}</td><td className="font-mono text-xs">{u.login}</td>
            <td>{canRole && u.id !== profile?.id ? <select className="input !py-1 !w-auto text-xs" value={u.role} onChange={(e) => run(async () => { await admin.setRole(u.id, e.target.value); onChange() }, 'Рөл өзгертілді')}>{Object.entries(ROLE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select> : ROLE_LABEL[u.role]}</td>
            <td>{u.role === 'student' ? <select className="input !py-1 !w-auto text-xs" value={u.class_id ?? ''} onChange={(e) => run(async () => { await db.update('profiles', { id: u.id }, { class_id: e.target.value || null }); onChange() }, 'Сынып өзгертілді')}><option value="">—</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.grade}{c.letter}</option>)}</select> : ''}</td>
            <td>{u.xp}</td>
            <td className="whitespace-nowrap space-x-1">
              <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => setCard(u)}>Формуляр</button>
              <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => { setReset(u); setPw(Math.random().toString(36).slice(2, 9)) }}>Құпиясөз</button>
              {u.role === 'student' && <button className={`btn-ghost !px-2 !py-1 text-xs ${u.public_consent ? '!text-emerald2-600' : ''}`} title="Ата-ана келісімі: аты рейтинг пен TV-де көрсетіле ме" onClick={() => run(async () => { await db.update('profiles', { id: u.id }, { public_consent: !u.public_consent }); onChange() }, u.public_consent ? 'Келісім алынып тасталды' : 'Келісім белгіленді')}>{u.public_consent ? '✓ Келісім' : 'Келісім жоқ'}</button>}
              {u.id !== profile?.id && <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => run(async () => { await db.update('profiles', { id: u.id }, { active: !u.active }); onChange() }, u.active ? 'Бұғатталды' : 'Белсендірілді')}>{u.active ? 'Бұғаттау' : 'Ашу'}</button>}
              {extra?.(u)}
            </td>
          </tr>
        ))}</tbody></table>
      <Modal open={!!reset} onClose={() => setReset(null)} title={`Құпиясөзді жаңарту: ${reset?.full_name}`}>
        <form onSubmit={(e) => { e.preventDefault(); run(async () => { await admin.resetPassword(reset!.id, pw); setReset(null) }, `Жаңа құпиясөз: ${pw}`) }}>
          <Field label="Жаңа құпиясөз"><input className="input font-mono" minLength={6} required value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <p className="text-xs text-slate-500 mb-3">Құпиясөзді оқушыға жеке беріңіз. Кейін ол өз кабинетінде ауыстыра алады.</p>
          <button className="btn-primary w-full">Сақтау</button>
        </form>
      </Modal>
      <Modal open={!!card} onClose={() => setCard(null)} title="Электронды оқырман формуляры" wide>{card && <Formular user={card} />}</Modal>
    </div>
  )
}

export function Formular({ user }: { user: Profile }) {
  const { booksById, classes } = useApp()
  const [data, setData] = useState<{ loans: any[]; reads: any[] } | null>(null)
  useEffect(() => { Promise.all([db.list('loans', { eq: { user_id: user.id }, order: ['issued_at', false] }), db.list('readings', { eq: { user_id: user.id } })]).then(([loans, reads]) => setData({ loans, reads })) }, [user.id])
  const c = classes.find((x) => x.id === user.class_id)
  const rows = (data?.loans ?? []).map((l) => [booksById.get(l.book_id)?.title ?? '', fmtDate(l.issued_at), fmtDate(l.due_at), l.returned_at ? fmtDate(l.returned_at) : (new Date(l.due_at) < new Date() ? 'Мерзімі өтті!' : 'Оқырманда')])
  return (
    <div>
      <div className="grid sm:grid-cols-4 gap-2 text-sm mb-4">
        <div><b>Аты-жөні:</b> {user.full_name}</div><div><b>Билет:</b> {user.reader_card_no}</div><div><b>Сынып:</b> {c ? `${c.grade}${c.letter}` : '—'}</div><div><b>Расталған оқу:</b> {data?.reads.length ?? '…'}</div>
      </div>
      <table className="table"><thead><tr><th>Кітап</th><th>Берілді</th><th>Мерзімі</th><th>Қайтарылды</th></tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((x, k) => <td key={k}>{x}</td>)}</tr>)}</tbody></table>
      {!rows.length && <p className="text-slate-500 text-sm py-3">Кітап алу тарихы жоқ.</p>}
      <button className="btn-ghost mt-3" onClick={() => printHtml('Оқырман формуляры', reportHtml(`Оқырман формуляры: ${user.full_name}`, `Билет ${user.reader_card_no ?? ''} · Сынып ${c ? c.grade + c.letter : ''}`, ['Кітап', 'Берілді', 'Мерзімі', 'Қайтарылды'], rows))}><Printer size={16} />Басып шығару / PDF</button>
    </div>
  )
}

// ───────── Сертификат ─────────
export async function printCertificate(cert: Certificate, name: string, school: string) {
  const qr = await qrDataUrl(`KITAP52 сертификат ${cert.code}`, 200)
  printHtml('Сертификат', `
  <style>@page{size:A4 landscape;margin:0} body{margin:0} .c{width:297mm;height:210mm;box-sizing:border-box;padding:18mm;background:linear-gradient(135deg,#071533,#12306f);color:#fff;position:relative;font-family:Montserrat}
  .in{border:3px solid #e0a91b;border-radius:18px;height:100%;box-sizing:border-box;padding:14mm;text-align:center;position:relative}
  h1{font-size:54px;color:#ffe08a;letter-spacing:6px;margin:6mm 0 2mm} .n{font-family:'PT Serif';font-size:40px;margin:8mm 0 4mm;border-bottom:2px solid #e0a91b;display:inline-block;padding:0 12mm 2mm}
  .q{position:absolute;right:14mm;bottom:12mm;background:#fff;border-radius:10px;padding:4px} .l{position:absolute;left:14mm;bottom:12mm;text-align:left;font-size:12px;color:#cbd5e1}</style>
  <div class="c"><div class="in"><div style="font-size:14px;letter-spacing:4px;color:#4cc9f0">KITAP 52 — БОЛАШАҚТЫҢ SMART КІТАПХАНАСЫ</div>
  <h1>СЕРТИФИКАТ</h1><div style="font-size:18px">Осы сертификат</div><div class="n">${esc(name)}</div>
  <div style="font-size:20px;max-width:200mm;margin:0 auto">${esc(cert.title)}</div>
  <div style="margin-top:8mm;font-size:14px;color:#cbd5e1">${esc(school)}<br>«Кітап оқы. Білім жина. Болашағыңды жаса!»</div>
  <div class="l">Берілген күні: ${fmtDate(cert.issued_at)}<br>Тіркеу коды: ${esc(cert.code)}<br><br>Кітапханашы: ____________</div>
  <img class="q" src="${qr}" width="110" height="110"></div></div>`)
}

export function useReportPeriods() {
  const now = new Date()
  const start = (p: string) => {
    const d = new Date(now)
    if (p === 'day') d.setHours(0, 0, 0, 0)
    else if (p === 'month') { d.setDate(1); d.setHours(0, 0, 0, 0) }
    else if (p === 'quarter') { d.setMonth(Math.floor(d.getMonth() / 3) * 3, 1); d.setHours(0, 0, 0, 0) }
    else { const y = d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1; d.setFullYear(y, 8, 1); d.setHours(0, 0, 0, 0) }
    return d
  }
  return { start, label: { day: 'Күндік', month: 'Айлық', quarter: 'Тоқсандық', year: 'Жылдық (оқу жылы)' } as Record<string, string> }
}
