import { AnimatePresence, motion } from 'framer-motion'
import { Shuffle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookButtons } from '../components/BookActions'
import { BookCover, Empty, LoginPrompt, Modal, PageHeader } from '../components/ui'
import { db } from '../lib/api'
import { useApp, useLoad } from '../lib/store'
import type { Book, Mystery as M } from '../lib/types'

const WRAP = ['from-rose-500 to-pink-400', 'from-sky2-500 to-indigo-500', 'from-emerald2-500 to-teal-400', 'from-gold-500 to-amber-400', 'from-violet-500 to-fuchsia-400', 'from-cyan-500 to-blue-500']

export default function Mystery() {
  const { booksById, books, profile } = useApp()
  const [list] = useLoad(async () => profile ? db.list<M>('mystery_books', { eq: { active: true } }) : [], [profile?.id])
  const [opened, setOpened] = useState<{ book: Book; hints?: string[] } | null>(null)
  const [shaking, setShaking] = useState<string | null>(null)
  const boxes = useMemo(() => (list ?? []).filter((m) => booksById.has(m.book_id)).sort(() => Math.random() - 0.5), [list, booksById])

  function open(id: string, book: Book, hints?: string[]) { setShaking(id); setTimeout(() => { setShaking(null); setOpened({ book, hints }) }, 900) }
  function random() {
    const pool = books.filter((b) => !b.archived)
    const b = pool[Math.floor(Math.random() * pool.length)]
    if (b) open('random', b)
  }
  if (!profile) return <div><PageHeader emoji="🎁" title="Құпия кітап" /><LoginPrompt /></div>

  return (
    <div>
      <PageHeader emoji="🎁" title="Құпия кітап" subtitle="Атауын көрмей, тек үш қызықты сипаттама бойынша таңда. Қорапты аш — кітабыңмен таныс!">
        <button className="btn-gold" onClick={random}><Shuffle size={18} />Кездейсоқ кітап</button>
      </PageHeader>
      {!boxes.length ? <Empty text="Құпия кітаптар әлі қосылмаған. Кітапханашы кабинетінен қосылады." emoji="🎁" /> : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {boxes.map((m, i) => (
            <motion.button key={m.id} whileHover={{ y: -6, rotate: -1 }} onClick={() => open(m.id, booksById.get(m.book_id)!, m.hints)} className="text-left">
              <motion.div animate={shaking === m.id ? { rotate: [0, -8, 8, -8, 8, 0], scale: [1, 1.05, 1.1, 1.05, 1.15, 0] } : {}} transition={{ duration: 0.9 }}
                className={`relative aspect-square rounded-3xl bg-gradient-to-br ${WRAP[i % WRAP.length]} shadow-xl overflow-hidden`}>
                <div className="absolute inset-y-0 left-1/2 w-8 -ml-4 bg-white/80" /><div className="absolute inset-x-0 top-1/2 h-8 -mt-4 bg-white/80" />
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[85%] text-6xl">🎀</div>
                <div className="absolute bottom-3 inset-x-3 text-white text-xs font-bold text-center bg-black/20 rounded-xl py-1">Құпия кітап №{i + 1}</div>
              </motion.div>
              <ul className="mt-3 space-y-1 text-sm">{m.hints.map((h) => <li key={h} className="card !p-2 !rounded-xl">{h}</li>)}</ul>
            </motion.button>
          ))}
        </div>
      )}
      <Modal open={!!opened} onClose={() => setOpened(null)} title="🎉 Сенің құпия кітабың!">
        <AnimatePresence>{opened && (
          <motion.div initial={{ scale: 0.3, rotateY: 180, opacity: 0 }} animate={{ scale: 1, rotateY: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 120 }} className="text-center space-y-3">
            <BookCover book={opened.book} className="w-40 mx-auto" />
            <h3 className="font-display text-2xl font-bold">{opened.book.title}</h3>
            <div className="text-slate-500">{opened.book.author}</div>
            <p className="text-sm">{opened.book.summary}</p>
            <div className="flex justify-center"><BookButtons book={opened.book} compact /></div>
            <Link to={`/book/${opened.book.id}`} className="text-sky2-500 font-semibold">Толығырақ →</Link>
          </motion.div>
        )}</AnimatePresence>
      </Modal>
    </div>
  )
}
