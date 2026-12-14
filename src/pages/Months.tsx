import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCatalogMeta } from '../components/BookActions'
import { BookCover, Field, Modal, PageHeader, Progress, useFileUrl } from '../components/ui'
import { db } from '../lib/api'
import { useAction, useApp, useLoad } from '../lib/store'
import type { Monthly, Review, XpEvent } from '../lib/types'
import { MONTHS } from '../lib/util'
import { VideoEmbed } from './BookPage'

export default function Months() {
  const { booksById, books, profile } = useApp()
  const [all, reload] = useLoad(() => db.list<Monthly>('monthly_books'), [])
  const years = useMemo(() => [...new Set((all ?? []).map((m) => m.year))].sort((a, b) => b - a), [all])
  const cur = new Date().getFullYear()
  const [year, setYear] = useState<number | null>(null)
  const y = year ?? (years.includes(cur) ? cur : years[0] ?? cur)
  const list = (all ?? []).filter((m) => m.year === y)
  const [events] = useLoad(async () => profile ? db.list<XpEvent>('xp_events', { eq: { user_id: profile.id, kind: 'monthly' } }) : [], [profile?.id])
  const done = new Set((events ?? []).filter((e) => e.ref.startsWith(y + '-')).map((e) => +e.ref.split('-')[1]))
  const [open, setOpen] = useState<number | null>(null)
  const [edit, setEdit] = useState<Monthly | null>(null)
  const nowM = new Date().getMonth() + 1
  const staff = profile && ['admin', 'librarian'].includes(profile.role)
  const { run, busy } = useAction()
  const m = list.find((x) => x.month === open)
  const mb = m ? booksById.get(m.book_id) : null
  const { rate } = useCatalogMeta()
  const [reviews] = useLoad(async () => mb ? db.list<Review>('reviews', { eq: { book_id: mb.id, status: 'approved' }, limit: 5 }) : [], [mb?.id])
  const video = useFileUrl(m?.video_url ?? mb?.video_url)

  return (
    <div>
      <PageHeader emoji="🕰️" title="«12 ай — 12 кітап»" subtitle="Жылдың әр айына бір кітап. 12 кітапты толық аяқтаған оқушыға электронды сертификат автоматты түрде беріледі.">
        {years.length > 1 && <select className="input !w-auto" value={y} onChange={(e) => setYear(+e.target.value)}>{years.map((yy) => <option key={yy}>{yy}</option>)}</select>}
      </PageHeader>
      {profile?.role === 'student' && (
        <div className="card mb-6 flex flex-wrap gap-4 items-center"><div className="text-3xl">🎓</div>
          <div className="flex-1 min-w-[200px]"><b>Сенің прогресің: {done.size} / 12</b><Progress value={(done.size / 12) * 100} className="mt-2" color="from-gold-400 to-emerald2-400" /></div>
          {done.size >= 12 && <Link to="/cabinet" className="btn-gold">Сертификатымды көру</Link>}
        </div>
      )}
      <div className="relative mx-auto aspect-square w-full max-w-[640px]">
        <div className="absolute inset-0 rounded-full bg-gradient-to-br from-navy-800 to-navy-950 shadow-[0_30px_80px_rgba(5,15,38,.5),inset_0_0_60px_rgba(76,201,240,.25)] border-[10px] border-gold-500/80 ornament-bg" />
        <div className="absolute inset-[16%] rounded-full border-2 border-dashed border-gold-400/30" />
        {/* тілдер */}
        <motion.div className="absolute left-1/2 top-1/2 w-1.5 h-[30%] -ml-[3px] origin-bottom bg-gold-400 rounded-full" style={{ marginTop: '-30%' }} animate={{ rotate: ((nowM - 1) / 12) * 360 + 15 }} transition={{ type: 'spring', stiffness: 40 }} />
        <motion.div className="absolute left-1/2 top-1/2 w-1 h-[38%] -ml-[2px] origin-bottom bg-sky2-400 rounded-full" style={{ marginTop: '-38%' }} animate={{ rotate: 360 }} transition={{ duration: 60, repeat: Infinity, ease: 'linear' }} />
        <div className="absolute left-1/2 top-1/2 w-6 h-6 -ml-3 -mt-3 rounded-full bg-gold-400 shadow-gold" />
        {MONTHS.map((name, i) => {
          const ang = (i / 12) * Math.PI * 2 - Math.PI / 2 + Math.PI / 12
          const mm = list.find((x) => x.month === i + 1); const b = mm ? booksById.get(mm.book_id) : null
          return (
            <motion.button key={name} onClick={() => setOpen(i + 1)} whileHover={{ scale: 1.12, zIndex: 5 }}
              className={`absolute w-[17%] -translate-x-1/2 -translate-y-1/2 text-center ${i + 1 === nowM ? 'drop-shadow-[0_0_18px_rgba(245,197,66,.9)]' : ''}`}
              style={{ left: `${50 + Math.cos(ang) * 38}%`, top: `${50 + Math.sin(ang) * 38}%` }}>
              {b ? <BookCover book={b} tilt={false} className="w-[70%] mx-auto" /> : <div className="aspect-[2/3] w-[70%] mx-auto rounded-lg bg-white/10" />}
              <div className={`text-[10px] sm:text-xs font-bold mt-1 ${i + 1 === nowM ? 'text-gold-300' : 'text-white'}`}>{done.has(i + 1) ? '✅ ' : ''}{name}</div>
            </motion.button>
          )
        })}
      </div>
      <Modal open={open !== null} onClose={() => setOpen(null)} title={`${MONTHS[(open ?? 1) - 1]} — айдың кітабы`} wide>
        {!m || !mb ? <div><p className="text-slate-500">Бұл айға кітап тағайындалмаған.</p>{staff && <button className="btn-primary mt-3" onClick={() => setEdit({ year: y, month: open!, book_id: books[0]?.id, plan: '', tasks: '', video_url: null, author_info: '', summary: '', quiz_id: null })}>Кітап тағайындау</button>}</div> : (
          <div className="grid md:grid-cols-[180px_1fr] gap-5">
            <div><BookCover book={mb} /><Link to={`/book/${mb.id}`} className="btn-ghost w-full mt-3 text-sm">Кітап парақшасы</Link></div>
            <div className="space-y-4">
              <div><h3 className="font-display text-2xl font-bold">{mb.title}</h3><div className="text-slate-500">{mb.author}</div></div>
              <Sec t="✍️ Автор туралы">{m.author_info || '—'}</Sec>
              <Sec t="📖 Қысқаша мазмұны">{m.summary || mb.summary}</Sec>
              <Sec t="📅 Оқу жоспары">{m.plan || '—'}</Sec>
              <Sec t="🎬 Бейнетаныстырылым">{video ? <VideoEmbed url={video} /> : 'Бейнетаныстырылым әлі қосылмаған.'}</Sec>
              <Sec t="🧩 Тапсырмалар">{m.tasks || '—'}</Sec>
              <Sec t="🧠 Тест">{m.quiz_id ? <Link className="btn-primary" to={`/quiz/${m.quiz_id}`}>Тест тапсыру (+100 XP, айлық тапсырма +200 XP)</Link> : 'Тест әлі тағайындалмаған.'}</Sec>
              <Sec t="💬 Оқырмандар пікірі">{reviews?.length ? reviews.map((r) => <p key={r.id} className="text-sm border-l-4 border-gold-400 pl-3 mb-2">{'★'.repeat(r.rating)} {r.body}</p>) : 'Әзірге пікір жоқ.'}</Sec>
              <Sec t="📊 Ай қорытындысы">Осы кітапты оқыған (расталған) оқушылар: <b>{rate.get(mb.id)?.reads ?? 0}</b> · Рейтинг: <b>{rate.get(mb.id)?.rating ?? '—'}</b></Sec>
              {staff && <button className="btn-ghost" onClick={() => setEdit(m)}>✏️ Айдың кітабын өзгерту</button>}
            </div>
          </div>
        )}
      </Modal>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={`${MONTHS[(edit?.month ?? 1) - 1]} ${edit?.year}`}>
        {edit && <form onSubmit={(e) => { e.preventDefault(); run(async () => { await db.upsert('monthly_books', edit, ['year', 'month']); reload(); setEdit(null) }, 'Сақталды') }}>
          <Field label="Кітап"><select className="input" value={edit.book_id} onChange={(e) => setEdit({ ...edit, book_id: e.target.value })}>{books.map((b) => <option key={b.id} value={b.id}>{b.title} — {b.author}</option>)}</select></Field>
          <Field label="Автор туралы"><textarea className="input" value={edit.author_info ?? ''} onChange={(e) => setEdit({ ...edit, author_info: e.target.value })} /></Field>
          <Field label="Оқу жоспары"><textarea className="input" value={edit.plan ?? ''} onChange={(e) => setEdit({ ...edit, plan: e.target.value })} /></Field>
          <Field label="Тапсырмалар"><textarea className="input" value={edit.tasks ?? ''} onChange={(e) => setEdit({ ...edit, tasks: e.target.value })} /></Field>
          <Field label="Бейне сілтемесі (YouTube немесе файл URL)"><input className="input" value={edit.video_url ?? ''} onChange={(e) => setEdit({ ...edit, video_url: e.target.value || null })} /></Field>
          <MonthQuizSelect value={edit.quiz_id} bookId={edit.book_id} onChange={(quiz_id) => setEdit({ ...edit, quiz_id })} />
          <button className="btn-primary w-full" disabled={busy}>Сақтау</button>
        </form>}
      </Modal>
    </div>
  )
}
function MonthQuizSelect({ value, bookId, onChange }: { value: string | null; bookId: string; onChange: (v: string | null) => void }) {
  const [qs] = useLoad(() => db.list<{ id: string; title: string; book_id: string }>('quizzes'), [])
  return <Field label="Тест"><select className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}><option value="">— жоқ —</option>{(qs ?? []).sort((a, b) => Number(b.book_id === bookId) - Number(a.book_id === bookId)).map((q) => <option key={q.id} value={q.id}>{q.book_id === bookId ? '★ ' : ''}{q.title}</option>)}</select></Field>
}
function Sec({ t, children }: { t: string; children: React.ReactNode }) {
  return <div><div className="font-bold mb-1">{t}</div><div className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{children}</div></div>
}
