import { Database, Download, RefreshCw, Trash2, Upload } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Empty, Field, Stat, Tabs } from '../components/ui'
import { admin, db, local, MODE, rpc, uploadFile } from '../lib/api'
import { useAction, useApp, useLoad } from '../lib/store'
import type { ClassRow, Profile } from '../lib/types'
import { downloadText, fmtDateTime, MONTHS } from '../lib/util'
import { LIB_TABS, LibPanel, type LibTab } from './Librarian'
import { PasswordChange } from './Student'
import TeacherCabinet from './Teacher'
import { RegisterUsers, UsersTable } from './shared'

type Tab = 'dash' | 'users' | 'classes' | 'teacher' | 'design' | 'system' | 'log' | LibTab
export default function AdminCabinet() {
  const [tab, setTab] = useState<Tab>('dash')
  return (
    <div>
      <h1 className="h2 mb-4">🛡️ Әкімші басқару панелі</h1>
      <Tabs value={tab} onChange={setTab} items={[
        { id: 'dash', label: '📊 Статистика' }, { id: 'users', label: '👤 Пайдаланушылар' }, { id: 'classes', label: '🏫 Сыныптар және оқу жылы' },
        ...LIB_TABS, { id: 'teacher', label: '👩‍🏫 Сынып талдауы' }, { id: 'design', label: '🎨 Дизайн және логотип' }, { id: 'system', label: '⚙️ Жүйе, резерв' }, { id: 'log', label: '📜 Әрекеттер журналы' },
      ]} />
      {tab === 'dash' && <Dashboard />}
      {tab === 'users' && <Users />}
      {tab === 'classes' && <Classes />}
      {tab === 'teacher' && <TeacherCabinet embedded />}
      {tab === 'design' && <Design />}
      {tab === 'system' && <System />}
      {tab === 'log' && <Log />}
      {LIB_TABS.some((t) => t.id === tab) && <LibPanel tab={tab as LibTab} />}
    </div>
  )
}

function Dashboard() {
  const { books, classes } = useApp()
  const [d] = useLoad(async () => {
    const [profiles, reads, loans, xp] = await Promise.all([db.list<Profile>('profiles'), db.list<any>('readings'), db.list<any>('loans'), db.list<any>('xp_events')])
    return { profiles, reads, loans, xp }
  }, [])
  const s = useMemo(() => {
    if (!d) return null
    const st = d.profiles.filter((p) => p.role === 'student' && p.active)
    const now = Date.now(), m30 = now - 30 * 864e5
    const active = new Set(d.xp.filter((e) => new Date(e.created_at).getTime() > m30).map((e) => e.user_id))
    const y = new Date().getFullYear()
    const monthly = MONTHS.map((m, i) => ({ m: m.slice(0, 3),
      reads: d.reads.filter((r) => { const t = new Date(r.created_at); return t.getFullYear() === y && t.getMonth() === i }).length,
      loans: d.loans.filter((r) => { const t = new Date(r.issued_at); return t.getFullYear() === y && t.getMonth() === i }).length,
      prev: d.reads.filter((r) => { const t = new Date(r.created_at); return t.getFullYear() === y - 1 && t.getMonth() === i }).length }))
    const cls = classes.map((c) => { const ids = st.filter((p) => p.class_id === c.id).map((p) => p.id); const a = ids.filter((id) => active.has(id)).length
      return { c: `${c.grade}${c.letter}`, n: ids.length, active: a, pct: ids.length ? Math.round((a / ids.length) * 100) : 0, xp: st.filter((p) => p.class_id === c.id).reduce((s, p) => s + p.xp, 0) } })
    return { st, active, monthly, low: cls.filter((c) => c.n > 0).sort((a, b) => a.pct - b.pct).slice(0, 5), topStudents: [...st].sort((a, b) => b.xp - a.xp).slice(0, 10), cls,
      staff: d.profiles.filter((p) => p.role !== 'student').length, totalXp: st.reduce((s, p) => s + p.xp, 0) }
  }, [d, classes])
  if (!s) return <Empty text="Жүктелуде…" />
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat icon="📚" label="Кітап атауы" value={books.filter((b) => !b.archived).length} />
        <Stat icon="👩‍🎓" label="Белсенді оқушылар" value={s.st.length} accent="emerald" />
        <Stat icon="🔥" label="30 күнде белсенді" value={`${s.active.size} (${s.st.length ? Math.round((s.active.size / s.st.length) * 100) : 0}%)`} accent="gold" />
        <Stat icon="⭐" label="Мектептің жалпы XP" value={s.totalXp} accent="violet" />
      </div>
      <div className="card h-80"><h3 className="font-bold mb-2">Айлық салыстырмалы диаграмма ({new Date().getFullYear()} / өткен жыл)</h3>
        <ResponsiveContainer height="88%"><BarChart data={s.monthly}><CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="m" fontSize={11} /><YAxis fontSize={11} allowDecimals={false} /><Tooltip /><Legend />
          <Bar dataKey="reads" name="Расталған оқу" fill="#2ee6a6" radius={[6, 6, 0, 0]} /><Bar dataKey="loans" name="Берілген кітап" fill="#22b4e6" radius={[6, 6, 0, 0]} /><Bar dataKey="prev" name="Өткен жыл (оқу)" fill="#cbd5e1" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
      <div className="grid lg:grid-cols-3 gap-5">
        <div className="card"><h3 className="font-bold mb-2">🏅 Белсенді оқушылар</h3>{s.topStudents.map((p, i) => <div key={p.id} className="flex justify-between py-1 text-sm border-b border-slate-200/50 dark:border-white/10"><span>{i + 1}. {p.full_name}</span><b>{p.xp}</b></div>)}</div>
        <div className="card"><h3 className="font-bold mb-2">⚠️ Оқу белсенділігі төмен сыныптар</h3>{s.low.length ? s.low.map((c) => <div key={c.c} className="flex justify-between py-1 text-sm border-b border-slate-200/50 dark:border-white/10"><span>{c.c} ({c.n} оқушы)</span><b className={c.pct < 30 ? 'text-rose-500' : ''}>{c.pct}% белсенді</b></div>) : <p className="text-sm text-slate-500">Дерек жоқ.</p>}</div>
        <div className="card"><h3 className="font-bold mb-2">🏫 Мектептің жалпы рейтингі</h3>{[...s.cls].sort((a, b) => b.xp - a.xp).slice(0, 10).map((c, i) => <div key={c.c} className="flex justify-between py-1 text-sm border-b border-slate-200/50 dark:border-white/10"><span>{i + 1}. {c.c}</span><b>{c.xp} XP</b></div>)}</div>
      </div>
    </div>
  )
}

function RegistrationSettings() {
  const [st, reload] = useLoad(async () => {
    const [s] = await db.list<{ key: string; value: any }>('settings', { eq: { key: 'registration' } })
    if (MODE === 'local') local.registrationState()
    const [c] = await db.list<{ key: string; value: string }>('app_secrets', { eq: { key: 'registration_code' } })
    return { enabled: s ? !!s.value?.enabled : MODE === 'local', code: c?.value ?? '' }
  }, [])
  const [code, setCode] = useState('')
  useEffect(() => { if (st) setCode(st.code) }, [st])
  const { busy, run } = useAction()
  const link = location.origin + location.pathname + '#/register'
  const save = (enabled: boolean, c = code) => run(async () => {
    if (c.trim().length < 4) throw new Error('Код кемінде 4 таңба болсын')
    await db.upsert('settings', { key: 'registration', value: { enabled }, updated_at: new Date().toISOString() }, ['key'])
    await db.upsert('app_secrets', { key: 'registration_code', value: c.trim().toUpperCase(), updated_at: new Date().toISOString() }, ['key'])
    reload()
  }, 'Тіркеу баптауы сақталды')
  if (!st) return null
  return (
    <div className={`card ${st.enabled ? 'bg-emerald2-400/10' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h3 className="font-bold text-lg">🎒 Оқушылардың өзі тіркелуі: {st.enabled ? <span className="text-emerald2-600">қосулы</span> : <span className="text-rose-500">өшірулі</span>}</h3>
        <button className={st.enabled ? 'btn-ghost' : 'btn-emerald'} disabled={busy} onClick={() => save(!st.enabled, st.code || code)}>{st.enabled ? 'Өшіру' : 'Қосу'}</button>
      </div>
      <div className="grid md:grid-cols-[1fr_auto] gap-3 items-end">
        <Field label="Мектептің тіркеу коды (оқушыларға сынып жетекшісі арқылы беріледі)">
          <div className="flex gap-2"><input className="input font-mono uppercase tracking-widest" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={16} />
            <button className="btn-ghost text-xs" onClick={() => setCode(Math.random().toString(36).slice(2, 8).toUpperCase())}>Жаңа код</button>
            <button className="btn-primary" disabled={busy || code === st.code} onClick={() => save(st.enabled)}>Сақтау</button></div>
        </Field>
        <button className="btn-ghost mb-3" onClick={() => { navigator.clipboard?.writeText(link); }}>Тіркелу сілтемесін көшіру</button>
      </div>
      <p className="text-xs text-slate-500">Сілтеме: <span className="font-mono">{link}</span>. Код бөгде адамдарға тараса, «Жаңа код» жасап сақтаңыз — ескі код бірден жарамсыз болады. Оқушы тек осы тізімдегі сыныптарды таңдай алады, сондықтан алдымен «Сыныптар» бөлімін толтырыңыз. Өзі тіркелген оқушының аты ата-ана келісімі белгіленгенше жария көрсетілмейді.</p>
    </div>
  )
}

function Users() {
  const [users, reload] = useLoad(() => db.list<Profile>('profiles', { order: ['full_name', true] }), [])
  const { run } = useAction()
  const { profile } = useApp()
  return (
    <div className="space-y-5">
      <RegistrationSettings />
      <RegisterUsers roles={['student', 'teacher', 'librarian', 'admin']} onDone={reload} />
      <UsersTable users={users ?? []} canRole onChange={reload} extra={(u) => u.id !== profile?.id && <button className="btn-ghost !px-2 !py-1 text-xs text-rose-500" onClick={() => confirm(`${u.full_name} — толық жою? Бұл әрекетті қайтару мүмкін емес.`) && run(async () => { await admin.deleteUser(u.id); reload() }, 'Жойылды')}><Trash2 size={12} /></button>} />
    </div>
  )
}

function Classes() {
  const { classes, reloadClasses } = useApp()
  const [teachers] = useLoad(() => db.list<Profile>('profiles', { eq: { role: 'teacher' } }), [])
  const [c, setC] = useState({ grade: 1, letter: 'А' })
  const [year, setYear] = useState(() => { const y = new Date().getMonth() >= 7 ? new Date().getFullYear() + 1 : new Date().getFullYear(); return `${y}-${y + 1}` })
  const { busy, run } = useAction()
  const ay = classes[0]?.academic_year ?? local.academicYear()
  return (
    <div className="grid lg:grid-cols-[340px_1fr] gap-5">
      <div className="space-y-5">
        <form className="card" onSubmit={(e) => { e.preventDefault(); run(async () => { await db.insert('classes', { grade: c.grade, letter: c.letter.trim().toUpperCase(), academic_year: ay, teacher_id: null }); reloadClasses() }, 'Сынып қосылды') }}>
          <h3 className="font-bold mb-3">🏫 Сынып қосу</h3>
          <div className="grid grid-cols-2 gap-2"><Field label="Сынып (1–11)"><select className="input" value={c.grade} onChange={(e) => setC({ ...c, grade: +e.target.value })}>{Array.from({ length: 11 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></Field>
            <Field label="Әрпі"><input className="input" maxLength={2} required value={c.letter} onChange={(e) => setC({ ...c, letter: e.target.value })} /></Field></div>
          <button className="btn-primary w-full" disabled={busy}>Қосу</button>
        </form>
        <div className="card">
          <h3 className="font-bold mb-2">🔄 Оқу жылын ауыстыру</h3>
          <p className="text-xs text-slate-500 mb-3">Барлық сынып бір сыныпқа көшеді (1→2, … 10→11). 11-сынып түлектерінің есептік жазбалары белсенді емес болады, бірақ олардың тарихы сақталады. Алдымен резервтік көшірме жасаңыз!</p>
          <Field label="Жаңа оқу жылы"><input className="input" value={year} onChange={(e) => setYear(e.target.value)} /></Field>
          <button className="btn-gold w-full" disabled={busy} onClick={() => confirm(`Оқу жылын ${year} етіп ауыстыру керек пе? Бұл әрекетті қайтару мүмкін емес.`) && run(async () => { await rpc('rollover_year', { new_year: year }); reloadClasses() }, 'Оқу жылы ауыстырылды')}><RefreshCw size={16} />Ауыстыру</button>
        </div>
      </div>
      <div className="card overflow-x-auto"><h3 className="font-bold mb-3">Сыныптар ({classes.length}) · {ay}</h3>
        <table className="table"><thead><tr><th>Сынып</th><th>Оқу жылы</th><th>Сынып жетекшісі (мұғалім)</th><th></th></tr></thead>
          <tbody>{classes.map((k: ClassRow) => <tr key={k.id}><td className="font-bold">{k.grade} «{k.letter}»{k.is_demo && <span className="chip ml-1 !text-[10px]">демо</span>}</td><td className="text-xs">{k.academic_year}</td>
            <td><select className="input !py-1 text-sm" value={k.teacher_id ?? ''} onChange={(e) => run(async () => { await db.update('classes', { id: k.id }, { teacher_id: e.target.value || null }); reloadClasses() }, 'Сақталды')}><option value="">—</option>{(teachers ?? []).map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}</select></td>
            <td><button className="btn-ghost !py-1 text-xs" onClick={() => confirm('Сыныпты жою керек пе? Оқушылар сыныпсыз қалады.') && run(async () => { await db.remove('classes', { id: k.id }); reloadClasses() }, 'Жойылды')}>Жою</button></td></tr>)}</tbody></table>
        {!classes.length && <p className="text-slate-500 text-center py-6">Сынып жоқ. Оқушыларды тіркегенде сыныптар автоматты түрде де жасалады.</p>}</div>
    </div>
  )
}

function Design() {
  const { school, reloadSettings, setDark, dark } = useApp()
  const [s, setS] = useState(school)
  const { busy, run } = useAction()
  const save = (v = s) => run(async () => { await db.upsert('settings', { key: 'school', value: v, updated_at: new Date().toISOString() }, ['key']); await reloadSettings() }, 'Сақталды')
  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <div className="card">
        <h3 className="font-bold mb-3">🏫 Мектеп және логотип</h3>
        <Field label="Мектеп атауы"><input className="input" value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} /></Field>
        <div className="flex items-center gap-3 mb-3"><img src={s.logo || 'logo.svg'} className="w-16 h-16 rounded-2xl" alt="" />
          <label className="btn-ghost cursor-pointer"><Upload size={16} />Логотип жүктеу<input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) run(async () => { const u = await uploadFile('media', f); const url = u.startsWith('idb://') ? await new Promise<string>((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result as string); fr.readAsDataURL(f) }) : u; setS({ ...s, logo: url }) }) }} /></label>
          {s.logo && <button className="btn-ghost text-xs" onClick={() => setS({ ...s, logo: null })}>Әдепкі логотип</button>}</div>
        <Field label="Кітап беру мерзімі (күн)"><input type="number" className="input" value={s.loan_days} onChange={(e) => setS({ ...s, loan_days: +e.target.value })} /></Field>
        <button className="btn-primary w-full" disabled={busy} onClick={() => save()}>Сақтау</button>
      </div>
      <div className="card">
        <h3 className="font-bold mb-3">🎨 Сайт дизайны</h3>
        <div className="grid grid-cols-2 gap-3">
          {[['default', 'Қою көк + алтын', 'from-navy-800 to-gold-400'], ['emerald', 'Изумруд', 'from-emerald2-600 to-sky2-400'], ['sky', 'Көгілдір аспан', 'from-sky2-500 to-indigo-500'], ['sunset', 'Алтын күз', 'from-amber-500 to-rose-500']].map(([id, l, g]) => (
            <button key={id} className={`rounded-2xl p-4 text-white font-bold bg-gradient-to-br ${g} ${s.theme === id ? 'ring-4 ring-sky2-400' : ''}`} onClick={() => { const v = { ...s, theme: id }; setS(v); save(v) }}>{l}</button>
          ))}
        </div>
        <button className="btn-ghost mt-4" onClick={() => setDark(!dark)}>Бұл құрылғыда: {dark ? 'түнгі' : 'күндізгі'} режим</button>
      </div>
    </div>
  )
}

function System() {
  const { busy, run } = useAction()
  const [tv, setTv] = useState(12)
  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <div className="card space-y-3">
        <h3 className="font-bold">💾 Резервтік көшірме</h3>
        <p className="text-sm text-slate-500">Барлық кестелердің толық көшірмесі JSON файл ретінде жүктеледі. Оны қауіпсіз жерде сақтаңыз (балалардың жеке деректері бар!).</p>
        <button className="btn-primary" disabled={busy} onClick={() => run(async () => downloadText(`kitap52-backup-${new Date().toISOString().slice(0, 10)}.json`, await admin.backup()), 'Көшірме жүктелді')}><Download size={16} />Көшірме жасау</button>
        {MODE === 'local' && <label className="btn-ghost cursor-pointer"><Upload size={16} />Көшірмеден қалпына келтіру<input type="file" accept=".json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f && confirm('Ағымдағы деректер көшірмемен ауыстырылады. Жалғастыру керек пе?')) run(async () => { local.importAll(await f.text()); location.reload() }) }} /></label>}
        {MODE === 'supabase' && <p className="text-xs text-slate-500">Supabase-та автоматты күнделікті көшірмелер де бар (Dashboard → Database → Backups). Қалпына келтіру нұсқаулығы — docs/ӘКІМШІ_НҰСҚАУЛЫҒЫ.md.</p>}
      </div>
      <div className="card space-y-3">
        <h3 className="font-bold">📺 Smart TV баптаулары</h3>
        <Field label="Слайд ұзақтығы (10–15 секунд)"><input type="number" min={10} max={15} className="input" value={tv} onChange={(e) => setTv(+e.target.value)} /></Field>
        <button className="btn-ghost" onClick={() => run(() => db.upsert('settings', { key: 'tv', value: { slide_seconds: tv } }, ['key']), 'Сақталды')}>Сақтау</button>
        <a href="#/tv" target="_blank" className="btn-primary">TV режимін ашу</a>
      </div>
      <div className="card space-y-3">
        <h3 className="font-bold"><Database size={16} className="inline" /> Сынақ (демо) деректер</h3>
        <p className="text-sm text-slate-500">Демо деректер «is_demo» белгісімен нақты мектеп статистикасынан бөлек сақталады және жария статистикаға кірмейді.</p>
        {MODE === 'local' ? <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" disabled={busy} onClick={() => run(() => local.addDemoData(), 'Демо деректер қосылды')}>Демо деректерді қосу</button>
          <button className="btn-danger" disabled={busy} onClick={() => confirm('Барлық демо деректер жойылады. Жалғастыру керек пе?') && run(async () => local.removeDemoData(), 'Демо деректер жойылды')}>Демо деректерді жою</button>
        </div> : <p className="text-xs text-slate-500">Supabase режимінде нақты пайдаланушыларды тіркеңіз; сынақ деректерін supabase/remove_demo.sql арқылы жоюға болады.</p>}
      </div>
      <div className="card space-y-3"><PasswordChange /></div>
    </div>
  )
}

function Log() {
  const [log] = useLoad(() => db.list<any>('audit_log', { order: ['created_at', false], limit: 300 }), [])
  const [users] = useLoad(() => db.list<Profile>('profiles'), [])
  const name = (id: string) => users?.find((u) => u.id === id)?.full_name ?? '—'
  return (
    <div className="card overflow-x-auto"><table className="table"><thead><tr><th>Уақыты</th><th>Пайдаланушы</th><th>Әрекет</th><th>Мәліметтер</th></tr></thead>
      <tbody>{(log ?? []).map((l) => <tr key={l.id}><td className="whitespace-nowrap">{fmtDateTime(l.created_at)}</td><td>{name(l.user_id)}</td><td className="font-mono text-xs">{l.action}</td><td className="font-mono text-[11px] max-w-md truncate">{JSON.stringify(l.details)}</td></tr>)}</tbody></table>
      {!log?.length && <p className="text-center text-slate-500 py-6">Журнал бос.</p>}</div>
  )
}
