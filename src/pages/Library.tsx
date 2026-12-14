import { motion } from 'framer-motion'
import { Filter, Search, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BookButtons, useCatalogMeta } from '../components/BookActions'
import { BookCover, Empty, PageHeader } from '../components/ui'
import { CATEGORIES } from '../data/seed'
import { useApp } from '../lib/store'

export default function Library() {
  const { books } = useApp()
  const [sp, setSp] = useSearchParams()
  const [q, setQ] = useState(sp.get('q') ?? '')
  const [cat, setCat] = useState(sp.get('cat') ?? '')
  const [age, setAge] = useState('')
  const [lang, setLang] = useState('')
  const [only, setOnly] = useState<'' | 'available' | 'ebook' | 'audio'>('')
  const [sort, setSort] = useState<'title' | 'year' | 'rating' | 'popular'>('title')
  const { avail, rate } = useCatalogMeta()

  const langs = useMemo(() => [...new Set(books.map((b) => b.language))].sort(), [books])
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    let r = books.filter((b) => !b.archived)
      .filter((b) => !s || `${b.title} ${b.author} ${b.summary ?? ''}`.toLowerCase().includes(s))
      .filter((b) => !cat || b.category === cat)
      .filter((b) => !age || (b.age_min <= +age && b.age_max >= +age))
      .filter((b) => !lang || b.language === lang)
      .filter((b) => only === 'available' ? (avail.get(b.id)?.free ?? 0) > 0 : only === 'ebook' ? !!(b.ebook_url && b.ebook_permitted) : only === 'audio' ? !!b.audio_url : true)
    r = [...r].sort((a, b) => sort === 'year' ? (b.year ?? 0) - (a.year ?? 0) : sort === 'rating' ? (rate.get(b.id)?.rating ?? 0) - (rate.get(a.id)?.rating ?? 0)
      : sort === 'popular' ? (rate.get(b.id)?.reads ?? 0) - (rate.get(a.id)?.reads ?? 0) : a.title.localeCompare(b.title, 'kk'))
    return r
  }, [books, q, cat, age, lang, only, sort, avail, rate])

  return (
    <div>
      <PageHeader emoji="📚" title="Электронды кітапхана" subtitle="Мектеп кітапханасының толық каталогы: іздеу, сүзгілеу, брондау, онлайн оқу және тыңдау." />
      <div className="card mb-5 space-y-3">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input className="input !pl-11 !py-3 text-base" placeholder="Кітап атауы, автор немесе мазмұны бойынша іздеу…" value={q}
            onChange={(e) => { setQ(e.target.value); setSp(e.target.value ? { q: e.target.value } : {}) }} />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          <select className="input" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Барлық санат</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          <select className="input" value={age} onChange={(e) => setAge(e.target.value)}><option value="">Кез келген жас</option>{Array.from({ length: 13 }, (_, i) => i + 6).map((a) => <option key={a} value={a}>{a} жас</option>)}</select>
          <select className="input" value={lang} onChange={(e) => setLang(e.target.value)}><option value="">Барлық тіл</option>{langs.map((l) => <option key={l}>{l}</option>)}</select>
          <select className="input" value={only} onChange={(e) => setOnly(e.target.value as any)}><option value="">Барлығы</option><option value="available">Қазір қолжетімді</option><option value="ebook">Онлайн оқуға болады</option><option value="audio">Аудионұсқасы бар</option></select>
          <select className="input" value={sort} onChange={(e) => setSort(e.target.value as any)}><option value="title">Атауы (А–Я)</option><option value="year">Жылы (жаңасы)</option><option value="rating">Рейтинг</option><option value="popular">Ең көп оқылған</option></select>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button className={`chip whitespace-nowrap ${!cat ? '!bg-navy-800 !text-white' : ''}`} onClick={() => setCat('')}><Filter size={12} />Барлығы</button>
          {CATEGORIES.map((c) => <button key={c} className={`chip whitespace-nowrap ${cat === c ? '!bg-navy-800 !text-white' : ''}`} onClick={() => setCat(c)}>{c}</button>)}
        </div>
      </div>
      <div className="text-sm text-slate-500 mb-3">Табылды: <b>{list.length}</b> кітап</div>
      {list.length === 0 ? <Empty text="Сұрауыңыз бойынша кітап табылмады. Зерекке сұрап көріңіз!" emoji="🔍" /> : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {list.map((b, i) => {
            const a = avail.get(b.id); const r = rate.get(b.id)
            return (
              <motion.div key={b.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.02 }} className="card flex gap-4">
                <Link to={`/book/${b.id}`} className="w-24 sm:w-28 shrink-0"><BookCover book={b} /></Link>
                <div className="min-w-0 flex-1 flex flex-col">
                  <Link to={`/book/${b.id}`} className="font-display font-bold leading-tight hover:text-sky2-500">{b.title}</Link>
                  <div className="text-sm text-slate-600 dark:text-slate-300">{b.author}</div>
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    <span className="chip">{b.category}</span>
                    <span className="chip !bg-emerald2-400/15">{b.age_min}–{b.age_max} жас</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1.5 space-x-2">
                    <span>📅 {b.year ?? '—'}</span><span>📄 {b.pages ? `${b.pages} бет` : '— бет'}</span><span>🌐 {b.language}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 line-clamp-2">{b.summary}</p>
                  <div className="flex items-center gap-3 text-xs mt-1.5">
                    <span className={a?.free ? 'text-emerald2-600 font-bold' : 'text-slate-400'}>📗 {a ? `${a.free} / ${a.total} дана бос` : 'Дана тіркелмеген'}</span>
                    <span className="flex items-center gap-0.5 text-gold-500 font-bold"><Star size={12} fill="currentColor" />{r?.rating ?? '—'} <span className="text-slate-400 font-normal">({r?.reviews ?? 0} пікір)</span></span>
                  </div>
                  <div className="mt-auto pt-2"><BookButtons book={b} compact /></div>
                </div>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
