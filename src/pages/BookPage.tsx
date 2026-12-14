import { ArrowLeft, Star } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BookButtons, ShelfButtons, useCatalogMeta } from '../components/BookActions'
import { BookCover, Empty, Loader, Qr, useFileUrl } from '../components/ui'
import { db, rpc } from '../lib/api'
import { useAction, useApp, useLoad } from '../lib/store'
import type { Review } from '../lib/types'
import { appUrl, fmtDate } from '../lib/util'

export function VideoEmbed({ url }: { url: string }) {
  const yt = url.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/)
  if (yt) return <iframe className="w-full aspect-video rounded-2xl" src={`https://www.youtube-nocookie.com/embed/${yt[1]}`} title="Бейнетаныстырылым" allowFullScreen />
  return <video className="w-full rounded-2xl" src={url} controls preload="metadata" />
}

export default function BookPage() {
  const { id } = useParams()
  const { booksById, ready, profile } = useApp()
  const book = booksById.get(id!)
  const { avail, rate } = useCatalogMeta()
  const [reviews, reloadReviews] = useLoad(() => db.list<Review>('reviews', { eq: { book_id: id }, order: ['created_at', false] }), [id])
  const [quizzes] = useLoad(() => rpc<{ id: string; title: string; book_id: string; count: number }[]>('list_quizzes'), [])
  const audio = useFileUrl(book?.audio_url)
  const video = useFileUrl(book?.video_url)
  const [rating, setRating] = useState(5)
  const [body, setBody] = useState('')
  const { busy, run } = useAction()
  const nav = useNavigate()
  if (!ready) return <Loader />
  if (!book) return <Empty text="Кітап табылмады." emoji="📕" />
  const a = avail.get(book.id); const r = rate.get(book.id)
  const bookQuizzes = (quizzes ?? []).filter((q) => q.book_id === book.id)
  const visible = (reviews ?? []).filter((x) => x.status === 'approved' || x.user_id === profile?.id)

  return (
    <div className="space-y-6">
      <button className="btn-ghost" onClick={() => nav(-1)}><ArrowLeft size={16} />Артқа</button>
      <div className="card grid md:grid-cols-[220px_1fr_180px] gap-6">
        <BookCover book={book} className="w-44 md:w-full mx-auto" />
        <div>
          <span className="chip">{book.category}</span>
          <h1 className="h1 mt-2 !text-3xl md:!text-4xl">{book.title}</h1>
          <div className="text-lg text-slate-600 dark:text-slate-300 mt-1">{book.author}</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-4 text-sm">
            <Info k="Шыққан жылы" v={book.year ?? '—'} /><Info k="Бет саны" v={book.pages ?? '—'} /><Info k="Жас ерекшелігі" v={`${book.age_min}–${book.age_max}`} />
            <Info k="Оқу тілі" v={book.language} /><Info k="Қолжетімді дана" v={a ? `${a.free} / ${a.total}` : '0'} />
            <Info k="Рейтинг" v={<span className="flex items-center gap-1 text-gold-500"><Star size={14} fill="currentColor" />{r?.rating ?? '—'} ({r?.reviews ?? 0})</span>} />
          </div>
          <p className="mt-4 leading-relaxed">{book.summary}</p>
          <div className="mt-5 space-y-3"><BookButtons book={book} /><ShelfButtons book={book} /></div>
        </div>
        <div className="flex flex-col items-center gap-2 text-center">
          <Qr text={appUrl(`/book/${book.id}`)} size={160} />
          <span className="text-xs text-slate-500">Кітаптың жеке QR-коды</span>
          {book.isbn && <span className="text-xs text-slate-500">ISBN: {book.isbn}</span>}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card space-y-4">
          <h2 className="font-display text-xl font-bold">🎧 Аудиоүзінді және бейнетаныстырылым</h2>
          {audio ? <audio controls className="w-full" src={audio} preload="none" /> : <p className="text-sm text-slate-500">Аудиоүзінді әлі жүктелмеген. Кітапханашы кабинетінен қосылады.</p>}
          {video ? <VideoEmbed url={video} /> : <p className="text-sm text-slate-500">Бейнетаныстырылым (буктрейлер) әлі қосылмаған. Буктрейлер дайындап, 150 XP ал!</p>}
        </div>
        <div className="card">
          <h2 className="font-display text-xl font-bold mb-3">🧠 Кітап бойынша тест</h2>
          {bookQuizzes.length ? bookQuizzes.map((q) => (
            <Link key={q.id} to={`/quiz/${q.id}`} className="flex justify-between items-center rounded-2xl p-3 bg-sky2-400/10 hover:bg-sky2-400/20 mb-2">
              <span className="font-semibold">{q.title}</span><span className="chip">{q.count} сұрақ · +100 XP</span>
            </Link>
          )) : <p className="text-sm text-slate-500">Бұл кітапқа тест әлі құрастырылмаған. Оқығаныңды кітапханашы немесе мұғалім растай алады.</p>}
          <p className="text-xs text-slate-500 mt-3">Тесттен сәтті өткенде кітап «оқылды» болып расталады және білім ағашың өседі 🌱</p>
        </div>
      </div>

      <div className="card">
        <h2 className="font-display text-xl font-bold mb-3">💬 Оқырмандар пікірі</h2>
        {profile?.role === 'student' && !reviews?.some((x) => x.user_id === profile.id) && (
          <form className="mb-5 space-y-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await db.insert('reviews', { book_id: book.id, user_id: profile.id, rating, body: body.trim(), status: 'pending' }); setBody(''); reloadReviews() }, 'Пікіріңіз модерацияға жіберілді. Жарияланғанда +30 XP!') }}>
            <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} onClick={() => setRating(n)}><Star size={26} className="text-gold-400" fill={n <= rating ? 'currentColor' : 'none'} /></button>)}</div>
            <textarea className="input min-h-[90px]" required minLength={20} placeholder="Кітап саған несімен ұнады? (кемінде 20 таңба)" value={body} onChange={(e) => setBody(e.target.value)} />
            <button className="btn-primary" disabled={busy}>Пікір қалдыру</button>
          </form>
        )}
        {!profile && <p className="text-sm text-slate-500 mb-3"><Link to="/login" className="text-sky2-500 font-semibold">Кіріп</Link>, пікір қалдырыңыз.</p>}
        {visible.length === 0 ? <p className="text-slate-500 text-sm">Әзірге пікір жоқ. Бірінші болып жаз!</p> : visible.map((rv) => (
          <div key={rv.id} className="border-t border-slate-200/60 dark:border-white/10 py-3">
            <div className="flex items-center gap-2"><span className="text-gold-500">{'★'.repeat(rv.rating)}{'☆'.repeat(5 - rv.rating)}</span><span className="text-xs text-slate-400">{fmtDate(rv.created_at)}</span>
              {rv.status === 'pending' && <span className="chip !bg-gold-400/20">Модерацияда</span>}</div>
            <p className="mt-1">{rv.body}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
function Info({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="rounded-2xl bg-white/50 dark:bg-white/5 p-2.5"><div className="text-[11px] text-slate-500">{k}</div><div className="font-bold">{v}</div></div>
}
