import { AnimatePresence, motion } from 'framer-motion'
import { Maximize, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookCover, Logo, Qr } from '../components/ui'
import { db, rpc } from '../lib/api'
import { useApp } from '../lib/store'
import type { EventRow, ForestTree, Monthly, News, PublicStats, Quote } from '../lib/types'
import { appUrl, fmtDate, fmtDateTime, MONTHS, treeStage } from '../lib/util'

type D = { stats: PublicStats; week: { name: string; class: string; points: number; avatar: string }[]; top: { name: string; class: string; xp: number; books: number; avatar: string }[]
  classes: { class: string; xp: number; books: number }[]; forest: ForestTree[]; quotes: Quote[]; monthly: Monthly[]; events: EventRow[]; news: News[] }

/** Мектеп дәлізіндегі теледидарға арналған толық экранды режим. Оқушылардың аты тек келісім болса көрсетіледі. */
export default function TV() {
  const { books, booksById, school } = useApp()
  const nav = useNavigate()
  const [d, setD] = useState<D | null>(null)
  const [i, setI] = useState(0)
  const [secs, setSecs] = useState(12)
  const [clock, setClock] = useState(new Date())

  async function load() {
    try {
      const [stats, week, top, classes, forest, quotes, monthly, events, news, tv] = await Promise.all([
        rpc('public_stats'), rpc('weekly_leaders', { lim: 10 }), rpc('leaderboard', { lim: 10 }), rpc('class_leaderboard'), rpc('forest'),
        db.list<Quote>('quotes'), db.list<Monthly>('monthly_books'), db.list<EventRow>('events', { order: ['starts_at', true] }), db.list<News>('news', { order: ['published_at', false], limit: 3 }),
        db.list<{ key: string; value: any }>('settings', { eq: { key: 'tv' } }),
      ])
      setD({ stats, week, top, classes, forest, quotes, monthly, events: events.filter((e) => new Date(e.starts_at).getTime() > Date.now() - 864e5).slice(0, 5), news })
      const s = tv[0]?.value?.slide_seconds; if (s) setSecs(Math.min(15, Math.max(10, s)))
    } catch (e) { console.warn(e) }
  }
  useEffect(() => { load(); const t = setInterval(load, 60_000); return () => clearInterval(t) }, [])
  useEffect(() => { const t = setInterval(() => setI((x) => x + 1), secs * 1000); return () => clearInterval(t) }, [secs])
  useEffect(() => { const t = setInterval(() => setClock(new Date()), 1000); return () => clearInterval(t) }, [])

  const newest = useMemo(() => [...books].filter((b) => !b.archived).sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '')).slice(0, 6), [books])
  const quote = d?.quotes.length ? d.quotes[Math.floor(Date.now() / 864e5) % d.quotes.length] : null
  const month = d?.monthly.find((m) => m.month === new Date().getMonth() + 1 && m.year === new Date().getFullYear()) ?? d?.monthly.find((m) => m.month === new Date().getMonth() + 1)
  const mb = month ? booksById.get(month.book_id) : null

  const slides: { key: string; title: string; body: React.ReactNode }[] = d ? [
    { key: 'forest', title: '🌳 Мектептің білім орманы', body: (
      <div className="flex flex-wrap gap-6 justify-center">{Object.entries(d.forest.reduce<Record<string, ForestTree[]>>((a, t) => ((a[t.class || '—'] ??= []).push(t), a), {})).slice(0, 12).map(([c, ts]) => (
        <div key={c} className="text-center"><div className="text-5xl leading-tight max-w-[360px]">{ts.slice(0, 30).map((t) => ['🟫', '🌰', '🌱', '🌿', '🌳', '🌸', '🍎', '🌟', '👑'][treeStage(t.books).index]).join('')}</div><div className="mt-2 font-bold text-xl">{c}</div><div className="opacity-70">{ts.reduce((s, t) => s + t.books, 0)} кітап</div></div>))}
        {!d.forest.length && <p className="text-3xl opacity-70">Орман жаңа ғана отырғызылды 🌱</p>}</div>) },
    { key: 'week', title: '⭐ Аптаның үздік оқырманы', body: d.week[0] ? (
      <div className="text-center"><motion.div className="text-[160px]" animate={{ rotate: [0, -6, 6, 0] }} transition={{ repeat: Infinity, duration: 3 }}>{d.week[0].avatar}</motion.div><div className="text-7xl font-extrabold text-gold-300">{d.week[0].name}</div><div className="text-4xl mt-3">{d.week[0].class} · {d.week[0].points} XP осы аптада</div></div>
    ) : <p className="text-4xl text-center opacity-70">Осы аптада алғашқы болып оқы! 📖</p> },
    { key: 'top10', title: '🏆 Үздік 10 оқырман', body: <div className="grid grid-cols-2 gap-x-12 gap-y-3 text-3xl max-w-6xl mx-auto">{d.top.map((r, k) => <div key={k} className={`flex justify-between rounded-2xl px-6 py-3 ${k < 3 ? 'bg-gold-400/25' : 'bg-white/10'}`}><span>{k + 1}. {r.avatar} {r.name} <span className="opacity-60 text-2xl">{r.class}</span></span><b>{r.xp}</b></div>)}</div> },
    { key: 'classes', title: '🏫 Үздік сыныптар', body: <div className="flex items-end justify-center gap-6 h-[50vh]">{d.classes.slice(0, 8).map((c, k) => { const max = d.classes[0]?.xp || 1; return <div key={c.class} className="text-center w-32"><div className="text-2xl font-bold mb-2">{c.xp}</div><motion.div initial={{ height: 0 }} animate={{ height: `${Math.max(8, (c.xp / max) * 40)}vh` }} className={`rounded-t-3xl ${k === 0 ? 'bg-gold-400' : 'bg-sky2-400/80'}`} /><div className="text-2xl font-bold mt-2">{c.class}</div></div> })}</div> },
    { key: 'new', title: '📚 Жаңа кітаптар', body: <div className="grid grid-cols-6 gap-8 max-w-7xl mx-auto">{newest.map((b) => <div key={b.id} className="text-center"><BookCover book={b} tilt={false} /><div className="mt-3 text-xl font-bold leading-tight">{b.title}</div><div className="opacity-70">{b.author}</div></div>)}</div> },
    { key: 'quote', title: '💬 Күннің дәйексөзі', body: quote && <div className="text-center max-w-6xl mx-auto"><div className="font-serif italic text-7xl leading-tight">«{quote.body}»</div><div className="text-4xl mt-8 text-gold-300">— {quote.author}</div></div> },
    { key: 'month', title: `🕰️ ${MONTHS[new Date().getMonth()]} айының кітабы`, body: mb ? <div className="flex gap-12 items-center justify-center"><BookCover book={mb} tilt={false} className="w-72" /><div className="max-w-2xl"><div className="text-6xl font-extrabold">{mb.title}</div><div className="text-3xl opacity-80 mt-2">{mb.author}</div><p className="text-2xl mt-6 opacity-90">{month?.plan}</p></div></div> : <p className="text-4xl text-center opacity-70">Айдың кітабы жақында жарияланады</p> },
    { key: 'stats', title: '📊 Мектептің оқу статистикасы', body: <div className="grid grid-cols-3 gap-8 max-w-6xl mx-auto text-center">{([['📚', 'кітап атауы', d.stats.books], ['👩‍🎓', 'оқырман', d.stats.readers], ['✅', 'оқылған кітап', d.stats.reads], ['🔥', 'бүгін белсенді', d.stats.active_today], ['🏅', 'айдың үздік сыныбы', d.stats.top_class ?? '—'], ['📖', 'ең көп оқылған', d.stats.top_book ?? '—']] as const).map(([e, l, v]) => <div key={l} className="rounded-3xl bg-white/10 p-8"><div className="text-5xl">{e}</div><div className="text-5xl font-extrabold mt-2 truncate">{v}</div><div className="text-2xl opacity-70">{l}</div></div>)}</div> },
    { key: 'events', title: '📅 Алдағы іс-шаралар', body: d.events.length ? <div className="space-y-5 max-w-5xl mx-auto">{d.events.map((e) => <div key={e.id} className="rounded-3xl bg-white/10 p-6 flex justify-between items-center text-3xl"><div><b>{e.title}</b><div className="text-2xl opacity-70">{e.place}</div></div><div className="text-gold-300">{fmtDateTime(e.starts_at)}</div></div>)}</div> : <p className="text-4xl text-center opacity-70">Жақын арада іс-шара жоқ</p> },
    { key: 'news', title: '📰 Кітапхана жаңалықтары', body: <div className="grid grid-cols-3 gap-8 max-w-7xl mx-auto">{d.news.map((n) => <div key={n.id} className="rounded-3xl bg-white/10 p-8"><div className="opacity-60 text-xl">{fmtDate(n.published_at)}</div><div className="text-3xl font-bold mt-2">{n.title}</div><p className="text-xl mt-3 opacity-90 line-clamp-6">{n.body}</p></div>)}</div> },
  ] : []
  const s = slides.length ? slides[i % slides.length] : null

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-navy-950 via-navy-900 to-indigo-950 text-white overflow-hidden ornament-bg cursor-none" onDoubleClick={() => document.documentElement.requestFullscreen?.()}>
      <div className="absolute top-0 inset-x-0 flex justify-between items-center px-10 py-6">
        <div className="scale-150 origin-left"><Logo size={44} /></div>
        <div className="text-center"><div className="text-2xl font-bold opacity-90">{school.name}</div><div className="text-gold-300 text-xl">Кітап оқы. Білім жина. Болашағыңды жаса!</div></div>
        <div className="text-right"><div className="text-5xl font-extrabold tabular-nums">{clock.toLocaleTimeString('kk-KZ', { hour: '2-digit', minute: '2-digit' })}</div><div className="opacity-70">{clock.toLocaleDateString('kk-KZ', { weekday: 'long', day: 'numeric', month: 'long' })}</div></div>
      </div>
      <AnimatePresence mode="wait">
        {s && <motion.div key={s.key + i} className="absolute inset-0 pt-40 pb-24 px-12 flex flex-col" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -40 }} transition={{ duration: 0.8 }}>
          <h1 className="font-display text-6xl font-extrabold text-center mb-12">{s.title}</h1>
          <div className="flex-1 flex flex-col justify-center">{s.body}</div>
        </motion.div>}
      </AnimatePresence>
      <div className="absolute bottom-6 left-10 right-10 flex items-center gap-6">
        <div className="flex gap-2 flex-1">{slides.map((x, k) => <div key={x.key} className="h-2 flex-1 rounded-full bg-white/15 overflow-hidden">{k === i % slides.length && <motion.div key={i} className="h-full bg-gold-400" initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: secs, ease: 'linear' }} />}</div>)}</div>
        <div className="flex items-center gap-3"><Qr text={appUrl('/')} size={70} /><span className="text-sm opacity-70 max-w-[140px]">Сканерле де, кітапханаға кір</span></div>
      </div>
      <div className="absolute top-2 right-2 flex gap-1 opacity-0 hover:opacity-100 cursor-auto">
        <button className="p-2 rounded-lg bg-white/10" onClick={() => document.documentElement.requestFullscreen?.()} title="Толық экран"><Maximize size={16} /></button>
        <button className="p-2 rounded-lg bg-white/10" onClick={() => nav('/')} title="Шығу"><X size={16} /></button>
      </div>
    </div>
  )
}
