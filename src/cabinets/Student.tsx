import { Award as AwardIcon, BookOpen, CalendarClock, ChartLine, ClipboardList, IdCard, NotebookPen, Settings, Trees } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Celebrate from '../components/Celebrate'
import { BookCover, Empty, Field, Logo, Progress, Qr, Tabs } from '../components/ui'
import { XP_RULES } from '../data/seed'
import { auth, db, rpc } from '../lib/api'
import { useAction, useApp, useLoad } from '../lib/store'
import type { Assignment, Award, Certificate, Diary, Loan, Reading, Reservation, ShelfRow, XpEvent } from '../lib/types'
import { fmtDate, levelOf, MONTHS, treeStage } from '../lib/util'
import { printCertificate } from './shared'

const AVATARS = ['🦉', '🦊', '🐼', '🐯', '🦁', '🐺', '🦄', '🐉', '🐢', '🐬', '🦅', '🐎', '🚀', '📚', '🌟', '🎨']

export default function StudentCabinet() {
  const { profile, refreshProfile, booksById, classes, school } = useApp()
  const p = profile!
  const [tab, setTab] = useState<'profile' | 'shelf' | 'diary' | 'stats' | 'awards' | 'loans' | 'tasks' | 'settings'>('profile')
  const [data, reload] = useLoad(async () => {
    const [shelf, reads, diary, xp, ua, awards, certs, loans, res, asg, recs] = await Promise.all([
      db.list<ShelfRow>('shelf', { eq: { user_id: p.id } }), db.list<Reading>('readings', { eq: { user_id: p.id } }),
      db.list<Diary>('diary', { eq: { user_id: p.id }, order: ['day', false] }), db.list<XpEvent>('xp_events', { eq: { user_id: p.id } }),
      db.list<{ award_code: string; created_at: string }>('user_awards', { eq: { user_id: p.id } }), db.list<Award>('awards'),
      db.list<Certificate>('certificates', { eq: { user_id: p.id } }), db.list<Loan>('loans', { eq: { user_id: p.id }, order: ['issued_at', false] }),
      db.list<Reservation>('reservations', { eq: { user_id: p.id, status: 'active' } }),
      p.class_id ? db.list<Assignment>('assignments', { eq: { class_id: p.class_id }, order: ['created_at', false] }) : Promise.resolve([]),
      db.list<{ id: string; book_id: string; note: string; to_user: string | null; to_class: string | null }>('recommendations'),
    ])
    return { shelf, reads, diary, xp, ua, awards, certs, loans, res, asg, recs: recs.filter((r) => r.to_user === p.id || r.to_class === p.class_id) }
  }, [p.id])
  const lvl = levelOf(p.xp)
  const cls = classes.find((c) => c.id === p.class_id)
  const reads = data?.reads.length ?? 0
  const tree = treeStage(reads)
  const todayPages = (data?.diary ?? []).filter((d) => d.day === new Date().toISOString().slice(0, 10)).reduce((s, d) => s + d.pages, 0)
  const activeLoans = (data?.loans ?? []).filter((l) => !l.returned_at)
  const overdue = activeLoans.filter((l) => new Date(l.due_at) < new Date())

  return (
    <div>
      <div className="card mb-5 bg-gradient-to-r from-navy-800 to-sky2-500 text-white flex flex-wrap items-center gap-5">
        <div className="text-6xl">{p.avatar}</div>
        <div className="flex-1 min-w-[200px]">
          <div className="text-sm opacity-80">{cls ? `${cls.grade} «${cls.letter}» сынып оқушысы` : 'Оқушы'}</div>
          <h1 className="font-display text-3xl font-extrabold">{p.full_name}</h1>
          <div className="mt-2 flex items-center gap-3"><span className="chip !bg-gold-400 !text-navy-900">{lvl.name}</span><span className="font-bold">{p.xp} XP</span></div>
          <Progress value={lvl.pct} className="mt-2 !bg-white/20" color="from-gold-300 to-gold-500" />
          {lvl.next && <div className="text-xs mt-1 opacity-80">«{lvl.next}» деңгейіне дейін {lvl.toNext} XP</div>}
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div><div className="text-3xl font-extrabold">{reads}</div><div className="text-xs opacity-80">кітап оқылды</div></div>
          <div><div className="text-3xl font-extrabold">{data?.ua.length ?? 0}</div><div className="text-xs opacity-80">марапат</div></div>
          <div><div className="text-3xl">{['🟫', '🌰', '🌱', '🌿', '🌳', '🌸', '🍎', '🌟', '👑'][tree.index]}</div><div className="text-xs opacity-80">{tree.name}</div></div>
        </div>
      </div>
      {overdue.length > 0 && <div className="card mb-4 !bg-rose-500/15 border-rose-400 text-rose-700 dark:text-rose-300 font-semibold">⚠️ Қайтару мерзімі өткен кітап бар: {overdue.map((l) => booksById.get(l.book_id)?.title).join(', ')}</div>}

      <Tabs value={tab} onChange={setTab} items={[
        { id: 'profile', label: 'Билет', icon: <IdCard size={16} /> }, { id: 'shelf', label: 'Менің сөрем', icon: <BookOpen size={16} /> },
        { id: 'diary', label: 'Күнделік', icon: <NotebookPen size={16} /> }, { id: 'stats', label: 'Статистика', icon: <ChartLine size={16} /> },
        { id: 'awards', label: 'Марапаттар', icon: <AwardIcon size={16} /> }, { id: 'loans', label: 'Мерзімдер', icon: <CalendarClock size={16} /> },
        { id: 'tasks', label: 'Тапсырмалар', icon: <ClipboardList size={16} /> }, { id: 'settings', label: 'Баптаулар', icon: <Settings size={16} /> },
      ]} />

      {tab === 'profile' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="rounded-3xl p-6 text-white bg-gradient-to-br from-navy-900 via-navy-700 to-emerald2-600 shadow-glow ornament-bg relative overflow-hidden">
            <div className="flex justify-between items-start"><Logo size={36} /><span className="text-xs opacity-80 text-right">Электронды<br />оқырман билеті</span></div>
            <div className="flex gap-4 items-end mt-6">
              <div className="flex-1"><div className="text-5xl mb-2">{p.avatar}</div><div className="font-display text-xl font-bold">{p.full_name}</div>
                <div className="text-sm opacity-80">{cls ? `${cls.grade} «${cls.letter}» сынып` : ''}</div><div className="font-mono mt-2 text-gold-300">№ {p.reader_card_no}</div>
                <div className="text-[10px] opacity-60 mt-1">{school.name}</div></div>
              <Qr text={`K52U:${p.id}`} size={120} />
            </div>
          </div>
          <div className="card space-y-4">
            <div><div className="font-bold mb-2">🎯 Күнделікті оқу мақсаты</div>
              <div className="flex items-center gap-3"><Progress value={(todayPages / p.daily_goal_pages) * 100} className="flex-1" /><span className="text-sm font-bold">{todayPages}/{p.daily_goal_pages} бет</span></div>
              <GoalEditor /></div>
            <div><div className="font-bold mb-2">🌳 Білім ағашым</div><p className="text-sm">{tree.name} · {reads} кітап{tree.next && ` · келесі кезеңге ${tree.next.min - reads} кітап`}</p><Link to="/forest" className="btn-emerald mt-2 text-sm"><Trees size={16} />Орманға бару</Link></div>
            <div><div className="font-bold mb-2">Аватар</div><div className="flex flex-wrap gap-1">{AVATARS.map((a) => <button key={a} className={`text-2xl w-11 h-11 rounded-xl ${p.avatar === a ? 'bg-sky2-400/30 ring-2 ring-sky2-400' : 'hover:bg-white/60 dark:hover:bg-white/10'}`} onClick={async () => { await db.update('profiles', { id: p.id }, { avatar: a }); refreshProfile() }}>{a}</button>)}</div></div>
          </div>
        </div>
      )}

      {tab === 'shelf' && <ShelfView shelf={data?.shelf ?? []} reads={data?.reads ?? []} />}
      {tab === 'diary' && <DiaryView diary={data?.diary ?? []} reload={reload} />}
      {tab === 'stats' && <Stats diary={data?.diary ?? []} xp={data?.xp ?? []} reads={data?.reads ?? []} />}
      {tab === 'awards' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
            {(data?.awards ?? []).map((a) => { const got = data?.ua.find((u) => u.award_code === a.code); return (
              <div key={a.code} className={`card text-center !p-4 ${got ? 'bg-gradient-to-b from-gold-300/30 to-transparent' : 'opacity-50 grayscale'}`}>
                <div className="text-4xl">{a.icon}</div><div className="font-bold text-sm mt-1">{a.title}</div><div className="text-[11px] text-slate-500">{a.description}</div>
                {got && <div className="text-[10px] text-emerald2-600 mt-1">✓ {fmtDate(got.created_at)}</div>}
              </div>) })}
          </div>
          <div className="card"><h3 className="font-bold mb-3">📜 Электронды сертификаттар</h3>
            {data?.certs.length ? data.certs.map((c) => <div key={c.id} className="flex justify-between items-center py-2 border-b border-slate-200/50 dark:border-white/10"><span>{c.title} · {fmtDate(c.issued_at)}</span><button className="btn-gold !py-1.5 text-sm" onClick={() => printCertificate(c, p.full_name, school.name)}>Ашу / PDF</button></div>)
              : <p className="text-sm text-slate-500">Әзірге сертификат жоқ. «12 ай — 12 кітап» жобасын аяқтасаң — автоматты түрде беріледі!</p>}</div>
        </div>
      )}
      {tab === 'loans' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="card"><h3 className="font-bold mb-3">📗 Қолымдағы кітаптар</h3>
            {activeLoans.length ? activeLoans.map((l) => { const days = Math.ceil((new Date(l.due_at).getTime() - Date.now()) / 864e5); return (
              <div key={l.id} className="flex justify-between py-2 border-b border-slate-200/50 dark:border-white/10"><span>{booksById.get(l.book_id)?.title}</span>
                <span className={`font-bold ${days < 0 ? 'text-rose-500' : days <= 3 ? 'text-gold-500' : 'text-emerald2-600'}`}>{days < 0 ? `${-days} күн кешікті` : `${days} күн қалды`} · {fmtDate(l.due_at)}</span></div>) }) : <p className="text-sm text-slate-500">Қолыңда кітап жоқ.</p>}</div>
          <div className="card"><h3 className="font-bold mb-3">🔖 Брондарым</h3>
            {data?.res.length ? data.res.map((r) => <div key={r.id} className="flex justify-between items-center py-2 border-b border-slate-200/50 dark:border-white/10"><span>{booksById.get(r.book_id)?.title}</span><CancelRes id={r.id} onDone={reload} /></div>) : <p className="text-sm text-slate-500">Бронь жоқ. Каталогтан кітап брондай аласың.</p>}</div>
        </div>
      )}
      {tab === 'tasks' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="card"><h3 className="font-bold mb-3">📋 Мұғалімнің тапсырмалары</h3>
            {data?.asg.length ? data.asg.map((a) => <div key={a.id} className="py-2 border-b border-slate-200/50 dark:border-white/10"><div className="font-semibold">{a.title}</div>{a.book_id && <Link className="text-sm text-sky2-500" to={`/book/${a.book_id}`}>📖 {booksById.get(a.book_id)?.title}</Link>}{a.note && <p className="text-sm">{a.note}</p>}{a.due_at && <div className="text-xs text-slate-500">Мерзімі: {fmtDate(a.due_at)}</div>}</div>) : <p className="text-sm text-slate-500">Тапсырма жоқ.</p>}</div>
          <div className="card"><h3 className="font-bold mb-3">💡 Саған ұсынылған кітаптар</h3>
            {data?.recs.length ? data.recs.map((r) => <Link key={r.id} to={`/book/${r.book_id}`} className="block py-2 border-b border-slate-200/50 dark:border-white/10"><b>{booksById.get(r.book_id)?.title}</b>{r.note && <div className="text-sm text-slate-500">{r.note}</div>}</Link>) : <p className="text-sm text-slate-500">Ұсыныс жоқ. Зерекке сұрап көр!</p>}</div>
        </div>
      )}
      {tab === 'settings' && <PasswordChange />}
    </div>
  )
}

function CancelRes({ id, onDone }: { id: string; onDone: () => void }) {
  const { run } = useAction()
  return <button className="btn-ghost !py-1 text-xs" onClick={() => run(async () => { await rpc('cancel_reservation', { rid: id }); onDone() }, 'Бронь тоқтатылды')}>Тоқтату</button>
}

function GoalEditor() {
  const { profile, refreshProfile } = useApp()
  const [v, setV] = useState(profile!.daily_goal_pages)
  return <div className="flex items-center gap-2 mt-2 text-sm">Мақсат: <input type="number" min={5} max={300} className="input !w-24 !py-1" value={v} onChange={(e) => setV(+e.target.value)} /> бет/күн
    <button className="btn-ghost !py-1 text-xs" onClick={async () => { await db.update('profiles', { id: profile!.id }, { daily_goal_pages: v }); refreshProfile() }}>Сақтау</button></div>
}

function ShelfView({ shelf, reads }: { shelf: ShelfRow[]; reads: Reading[] }) {
  const { booksById } = useApp()
  const readIds = new Set(reads.map((r) => r.book_id))
  const groups: [string, string, ShelfRow[]][] = [
    ['📖', 'Қазір оқып жатқан кітаптарым', shelf.filter((s) => s.status === 'reading')],
    ['✅', 'Оқыған кітаптарым (расталған)', [...readIds].map((id) => shelf.find((s) => s.book_id === id) ?? ({ book_id: id, progress: 100 } as ShelfRow))],
    ['🔖', 'Оқығым келетін кітаптар', shelf.filter((s) => s.status === 'want')],
    ['❤️', 'Таңдаулы кітаптар', shelf.filter((s) => s.favorite)],
  ]
  return (
    <div className="space-y-6">
      {groups.map(([e, t, list]) => (
        <div key={t}>
          <h3 className="font-display font-bold text-lg mb-2">{e} {t} <span className="text-slate-400 text-sm">({list.length})</span></h3>
          <div className="rounded-2xl p-4 pb-5 bg-gradient-to-b from-amber-900/10 to-amber-900/25 border-b-8 border-amber-800/60 flex gap-4 overflow-x-auto min-h-[120px]">
            {list.length ? list.map((s) => { const b = booksById.get(s.book_id); return b && (
              <Link key={s.book_id + t} to={`/book/${b.id}`} className="w-24 shrink-0"><BookCover book={b} /><Progress value={s.progress ?? 0} className="mt-2 !h-1.5" /><div className="text-[11px] mt-1 line-clamp-2">{b.title}</div></Link>) })
              : <div className="text-sm text-slate-500 self-center">Бос сөре. <Link to="/library" className="text-sky2-500">Каталогқа өту →</Link></div>}
          </div>
        </div>
      ))}
    </div>
  )
}

function DiaryView({ diary, reload }: { diary: Diary[]; reload: () => void }) {
  const { books, booksById, refreshProfile } = useApp()
  const [book, setBook] = useState('')
  const [pages, setPages] = useState(10)
  const [note, setNote] = useState('')
  const [party, setParty] = useState(0)
  const { busy, run } = useAction()
  return (
    <div className="grid lg:grid-cols-[360px_1fr] gap-5">
      <Celebrate open={party > 0} onClose={() => setParty(0)} title="Күнделік толтырылды!" icon="📝" xp={party} />
      <form className="card self-start" onSubmit={(e) => { e.preventDefault(); run(async () => { const xp = await rpc<number>('add_diary', { book: book || null, pages, note }); setNote(''); reload(); refreshProfile(); if (xp) setParty(xp) }, 'Жазба сақталды') }}>
        <h3 className="font-bold mb-3">✍️ Бүгінгі жазба (+10 XP, күніне бір рет)</h3>
        <Field label="Кітап"><select className="input" value={book} onChange={(e) => setBook(e.target.value)}><option value="">— таңда —</option>{books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</select></Field>
        <Field label="Оқылған бет саны"><input type="number" min={0} max={1000} className="input" value={pages} onChange={(e) => setPages(+e.target.value)} /></Field>
        <Field label="Ойым, әсерім"><textarea className="input min-h-[100px]" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Бүгін не оқыдым? Қай кейіпкер ұнады? Не үйрендім?" /></Field>
        <button className="btn-primary w-full" disabled={busy}>Сақтау</button>
      </form>
      <div className="space-y-3">
        {diary.length ? diary.map((d) => (
          <div key={d.id} className="card !p-4"><div className="flex justify-between text-sm"><b>{fmtDate(d.day)}</b><span className="chip">{d.pages} бет</span></div>
            {d.book_id && <div className="text-sm text-sky2-500">📖 {booksById.get(d.book_id)?.title}</div>}
            {d.note && <p className="mt-1">{d.note}</p>}
            {d.teacher_comment && <p className="mt-2 text-sm rounded-xl bg-emerald2-400/15 p-2">👩‍🏫 Мұғалім: {d.teacher_comment}</p>}</div>
        )) : <Empty text="Күнделік бос. Бүгіннен баста!" emoji="📔" />}
      </div>
    </div>
  )
}

function Stats({ diary, xp, reads }: { diary: Diary[]; xp: XpEvent[]; reads: Reading[] }) {
  const { booksById } = useApp()
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => { const d = new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10); return { day: d.slice(5), pages: diary.filter((x) => x.day === d).reduce((s, x) => s + x.pages, 0) } }), [diary])
  const months = useMemo(() => { const y = new Date().getFullYear(); return MONTHS.map((m, i) => ({ m: m.slice(0, 3), books: reads.filter((r) => { const d = new Date(r.created_at); return d.getFullYear() === y && d.getMonth() === i }).length })) }, [reads])
  const byKind = Object.entries(xp.reduce<Record<string, number>>((a, e) => ((a[e.kind] = (a[e.kind] ?? 0) + e.points), a), {})).map(([k, v]) => ({ name: XP_RULES[k]?.label ?? k, value: v }))
  const byCat = Object.entries(reads.reduce<Record<string, number>>((a, r) => { const c = booksById.get(r.book_id)?.category ?? '—'; a[c] = (a[c] ?? 0) + 1; return a }, {})).map(([name, value]) => ({ name, value }))
  const COL = ['#22b4e6', '#2ee6a6', '#f5c542', '#a78bfa', '#f472b6', '#fb923c', '#64748b']
  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <div className="card h-72"><h3 className="font-bold mb-2">Соңғы 14 күнде оқылған беттер</h3><ResponsiveContainer height="85%"><BarChart data={days}><XAxis dataKey="day" fontSize={11} /><YAxis fontSize={11} /><Tooltip /><Bar dataKey="pages" name="Бет" fill="#22b4e6" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
      <div className="card h-72"><h3 className="font-bold mb-2">Айлар бойынша оқылған кітаптар</h3><ResponsiveContainer height="85%"><BarChart data={months}><XAxis dataKey="m" fontSize={11} /><YAxis allowDecimals={false} fontSize={11} /><Tooltip /><Bar dataKey="books" name="Кітап" fill="#2ee6a6" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
      <div className="card h-80"><h3 className="font-bold mb-2">XP қайдан жиналды</h3>{byKind.length ? <ResponsiveContainer height="85%"><PieChart><Pie data={byKind} dataKey="value" nameKey="name" outerRadius={90} label={(e: any) => e.name}>{byKind.map((_, i) => <Cell key={i} fill={COL[i % COL.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer> : <p className="text-sm text-slate-500">Дерек жоқ.</p>}</div>
      <div className="card h-80"><h3 className="font-bold mb-2">Жанрлар бойынша</h3>{byCat.length ? <ResponsiveContainer height="85%"><PieChart><Pie data={byCat} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90} label={(e: any) => e.name}>{byCat.map((_, i) => <Cell key={i} fill={COL[i % COL.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer> : <p className="text-sm text-slate-500">Дерек жоқ.</p>}</div>
    </div>
  )
}

export function PasswordChange() {
  const [a, setA] = useState(''); const [b, setB] = useState('')
  const { busy, run } = useAction()
  return (
    <form className="card max-w-md" onSubmit={(e) => { e.preventDefault(); run(async () => { await auth.changePassword(a, b); setA(''); setB('') }, 'Құпиясөз өзгертілді') }}>
      <h3 className="font-bold mb-3">🔑 Құпиясөзді өзгерту</h3>
      <Field label="Қазіргі құпиясөз"><input type="password" className="input" required value={a} onChange={(e) => setA(e.target.value)} /></Field>
      <Field label="Жаңа құпиясөз (кемінде 6 таңба)"><input type="password" className="input" required minLength={6} value={b} onChange={(e) => setB(e.target.value)} /></Field>
      <button className="btn-primary w-full" disabled={busy}>Өзгерту</button>
    </form>
  )
}
