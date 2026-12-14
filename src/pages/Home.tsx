import { motion } from 'framer-motion'
import { Activity, BookMarked, BookOpen, Crown, Sparkles, Star, TrendingUp, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import HeroBook from '../components/HeroBook'
import { NAV } from '../components/Layout'
import { BookCover, Stat } from '../components/ui'
import { db, rpc } from '../lib/api'
import { useApp, useLoad } from '../lib/store'
import type { News, PublicStats, Quote } from '../lib/types'
import { fmtDate } from '../lib/util'

const TILE_STYLE: Record<string, string> = {
  '/library': 'from-sky2-400/30 to-navy-700/20', '/virtual': 'from-amber-400/30 to-orange-500/10', '/zerek': 'from-violet-400/30 to-sky2-400/10',
  '/kitapverse': 'from-indigo-500/30 to-fuchsia-400/10', '/forest': 'from-emerald2-400/35 to-lime-300/10', '/battle': 'from-rose-400/30 to-orange-400/10',
  '/months': 'from-gold-400/35 to-amber-200/10', '/mystery': 'from-pink-400/30 to-violet-400/10', '/audio': 'from-cyan-400/30 to-blue-400/10',
  '/rating': 'from-yellow-400/35 to-gold-500/10', '/news': 'from-slate-400/30 to-sky2-400/10', '/cabinet': 'from-teal-400/30 to-emerald2-400/10',
}
const TILE_DESC: Record<string, string> = {
  '/library': 'Іздеу, сүзгі, онлайн оқу, брондау', '/virtual': '3D сөрелер арасында серуенде', '/zerek': 'Ақылды үкі кітап ұсынады',
  '/kitapverse': '8 әлем, тапсырмалар мен деңгейлер', '/forest': 'Оқыған сайын ағашың өседі', '/battle': 'PIN-кодпен сыныптық сайыс',
  '/months': 'Жылдың 12 кітабы бір сағатта', '/mystery': 'Сыйлық қорабындағы жұмбақ кітап', '/audio': 'Тыңда да, елесте',
  '/rating': 'Үздік оқырмандар мен сыныптар', '/news': 'Іс-шаралар мен жаңалықтар', '/cabinet': 'Сөрең, ұпайың, марапатың',
}

export default function Home() {
  const { books, profile } = useApp()
  const [stats] = useLoad(() => rpc<PublicStats>('public_stats'), [])
  const [quotes] = useLoad(() => db.list<Quote>('quotes'), [])
  const [news] = useLoad(() => db.list<News>('news', { order: ['published_at', false], limit: 3 }), [])
  const day = Math.floor(Date.now() / 864e5)
  const quote = quotes?.length ? quotes[day % quotes.length] : null
  const newest = [...books].filter((b) => !b.archived).sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '')).slice(0, 8)
  const s = stats

  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-navy-950 via-navy-800 to-navy-700 text-white p-6 sm:p-10 ornament-bg">
        <div className="absolute inset-0 bg-[radial-gradient(800px_300px_at_80%_0%,rgba(46,230,166,.25),transparent)]" />
        <div className="relative grid lg:grid-cols-2 gap-6 items-center">
          <div>
            <span className="chip !bg-white/10 !text-gold-300"><Sparkles size={14} />№52 Б.Аралбаев атындағы орта мектеп</span>
            <h1 className="font-display text-4xl sm:text-6xl font-extrabold mt-4 leading-[1.05]">KITAP 52<br /><span className="gradient-text">Болашақтың SMART кітапханасы</span></h1>
            <p className="mt-5 text-lg sm:text-xl text-sky-100 font-semibold">Кітап оқы. Білім жина. Болашағыңды жаса!</p>
            <div className="flex flex-wrap gap-3 mt-7">
              <Link to="/library" className="btn-gold"><BookOpen size={18} />Кітап таңдау</Link>
              <Link to="/zerek" className="btn bg-white/10 hover:bg-white/20 border border-white/20">🦉 Зерекпен сөйлесу</Link>
              {!profile && <Link to="/login" className="btn bg-white/10 hover:bg-white/20 border border-white/20">Жүйеге кіру</Link>}
            </div>
          </div>
          <HeroBook />
        </div>
      </section>

      <section>
        <h2 className="h2 mb-4">📊 Кітапхана бүгін</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          <Stat icon={<BookOpen />} label="Кітап қоры (атау)" value={s?.books ?? '…'} />
          <Stat icon={<Users />} label="Тіркелген оқырмандар" value={s?.readers ?? '…'} accent="emerald" />
          <Stat icon={<BookMarked />} label="Оқылған кітаптар (расталған)" value={s?.reads ?? '…'} accent="gold" />
          <Stat icon={<Activity />} label="Бүгінгі белсенді оқырмандар" value={s?.active_today ?? '…'} accent="violet" />
          <Stat icon={<Crown />} label="Айдың үздік оқырманы" value={<span className="text-lg">{s?.top_reader ?? '—'}</span>} accent="gold" />
          <Stat icon={<Star />} label="Айдың үздік сыныбы" value={s?.top_class ?? '—'} />
          <Stat icon={<TrendingUp />} label="Ең көп оқылған кітап" value={<span className="text-lg">{s?.top_book ?? '—'}</span>} accent="emerald" />
          <Stat icon={<Sparkles />} label="Соңғы 30 күнде қосылған кітап" value={s?.new_books ?? '…'} accent="violet" />
        </div>
        <p className="text-xs text-slate-500 mt-2">Статистика деректер қорынан нақты уақытта есептеледі. Демо деректер есепке кірмейді.</p>
      </section>

      {quote && (
        <motion.section initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="card text-center py-8 bg-gradient-to-r from-gold-300/20 to-emerald2-400/10">
          <div className="text-xs uppercase tracking-widest text-gold-500 font-bold mb-2">Күннің дәйексөзі</div>
          <blockquote className="font-serif text-2xl sm:text-3xl italic">«{quote.body}»</blockquote>
          <div className="mt-2 text-slate-500 font-semibold">— {quote.author}</div>
        </motion.section>
      )}

      <section>
        <h2 className="h2 mb-4">🧭 Бөлімдер</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
          {NAV.filter((n) => n.to !== '/').map(({ to, label, icon: I }, i) => (
            <motion.div key={to} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.03 }}>
              <Link to={to} className={`card block h-full bg-gradient-to-br ${TILE_STYLE[to]} hover:-translate-y-1 hover:shadow-glow transition`}>
                <I className="mb-3" size={28} />
                <div className="font-display font-bold text-lg leading-tight">{label}</div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">{TILE_DESC[to]}</div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      <section>
        <div className="flex justify-between items-end mb-4"><h2 className="h2">📚 Жаңадан қосылған кітаптар</h2><Link to="/library" className="text-sm font-semibold text-sky2-500">Барлығы →</Link></div>
        <div className="flex gap-4 overflow-x-auto pb-4 snap-x">
          {newest.map((b) => (
            <Link key={b.id} to={`/book/${b.id}`} className="w-32 sm:w-36 shrink-0 snap-start">
              <BookCover book={b} />
              <div className="mt-2 text-sm font-semibold leading-tight line-clamp-2">{b.title}</div>
              <div className="text-xs text-slate-500">{b.author}</div>
            </Link>
          ))}
        </div>
      </section>

      {!!news?.length && (
        <section>
          <div className="flex justify-between items-end mb-4"><h2 className="h2">📰 Жаңалықтар</h2><Link to="/news" className="text-sm font-semibold text-sky2-500">Барлығы →</Link></div>
          <div className="grid md:grid-cols-3 gap-4">
            {news.map((n) => (
              <Link to="/news" key={n.id} className="card hover:shadow-glow transition">
                <div className="text-xs text-slate-500">{fmtDate(n.published_at)}</div>
                <div className="font-bold mt-1">{n.title}</div>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 line-clamp-3">{n.body}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
