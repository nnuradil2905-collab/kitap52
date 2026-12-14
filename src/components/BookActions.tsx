import { BookOpen, BookmarkPlus, CalendarCheck, Headphones, Heart, QrCode } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { db, rpc } from '../lib/api'
import { useAction, useApp, useLoad } from '../lib/store'
import type { Book, Copy, ShelfRow } from '../lib/types'
import { appUrl } from '../lib/util'
import { Modal, Qr } from './ui'

export function useCatalogMeta() {
  const [copies] = useLoad(() => db.list<Copy>('book_copies'), [])
  const [ratings] = useLoad(() => rpc<{ book_id: string; rating: number | null; reviews: number; reads: number }[]>('book_ratings'), [])
  const avail = new Map<string, { total: number; free: number }>()
  for (const c of copies ?? []) {
    const a = avail.get(c.book_id) ?? { total: 0, free: 0 }
    if (c.status !== 'written_off' && c.status !== 'lost') a.total++
    if (c.status === 'available') a.free++
    avail.set(c.book_id, a)
  }
  const rate = new Map((ratings ?? []).map((r) => [r.book_id, r]))
  return { avail, rate }
}

export function ShelfButtons({ book }: { book: Book }) {
  const { profile, toast } = useApp()
  const [row, reload] = useLoad(async () => profile ? (await db.list<ShelfRow>('shelf', { eq: { user_id: profile.id, book_id: book.id } }))[0] ?? null : null, [profile?.id, book.id])
  if (!profile || profile.role !== 'student') return null
  async function set(patch: Partial<ShelfRow>) {
    try {
      await db.upsert('shelf', { user_id: profile!.id, book_id: book.id, status: row?.status ?? 'want', favorite: row?.favorite ?? false, progress: row?.progress ?? 0, bookmarks: row?.bookmarks ?? [], updated_at: new Date().toISOString(), ...patch }, ['user_id', 'book_id'])
      reload(); toast('Сөре жаңартылды')
    } catch (e: any) { toast(e.message, 'err') }
  }
  return (
    <div className="flex flex-wrap gap-2">
      <button className={`btn-ghost text-sm ${row?.status === 'want' ? '!bg-sky2-400/20' : ''}`} onClick={() => set({ status: 'want' })}><BookmarkPlus size={16} />Оқығым келеді</button>
      <button className={`btn-ghost text-sm ${row?.status === 'reading' ? '!bg-sky2-400/20' : ''}`} onClick={() => set({ status: 'reading' })}><BookOpen size={16} />Қазір оқып жатырмын</button>
      <button className={`btn-ghost text-sm ${row?.favorite ? '!text-rose-500' : ''}`} onClick={() => set({ favorite: !row?.favorite })}><Heart size={16} fill={row?.favorite ? 'currentColor' : 'none'} />Таңдаулы</button>
    </div>
  )
}

export function BookButtons({ book, compact }: { book: Book; compact?: boolean }) {
  const { profile } = useApp()
  const { busy, run } = useAction()
  const nav = useNavigate()
  const [qr, setQr] = useState(false)
  const canRead = book.ebook_url && book.ebook_permitted
  return (
    <div className={`flex flex-wrap gap-2 ${compact ? 'text-xs' : ''}`}>
      <button className="btn-primary !px-3 !py-2" disabled={busy} onClick={() => profile ? run(() => rpc('reserve_book', { book: book.id }), 'Кітап брондалды! Кітапханашы дайындап қояды.') : nav('/login')}>
        <CalendarCheck size={16} />Брондау
      </button>
      {canRead
        ? <Link to={`/read/${book.id}`} className="btn-emerald !px-3 !py-2"><BookOpen size={16} />Онлайн оқу</Link>
        : <button className="btn-ghost !px-3 !py-2" disabled title="Электронды нұсқасы әлі жүктелмеген немесе пайдалануға рұқсат жоқ"><BookOpen size={16} />Онлайн оқу</button>}
      {book.audio_url
        ? <Link to={`/audio?b=${book.id}`} className="btn-ghost !px-3 !py-2"><Headphones size={16} />Тыңдау</Link>
        : <button className="btn-ghost !px-3 !py-2" disabled title="Аудионұсқа әлі жүктелмеген"><Headphones size={16} />Тыңдау</button>}
      <button className="btn-ghost !px-3 !py-2" onClick={() => setQr(true)} aria-label="QR-код"><QrCode size={16} />{!compact && 'QR'}</button>
      <Modal open={qr} onClose={() => setQr(false)} title={book.title}>
        <div className="flex flex-col items-center gap-3">
          <Qr text={appUrl(`/book/${book.id}`)} size={240} />
          <p className="text-sm text-slate-500 text-center">Сканерлегенде кітаптың жеке парақшасы ашылады: ақпарат, аудиоүзінді, тест, пікірлер, брондау.</p>
          <Link to="/qr-print" className="btn-ghost">Барлық QR-кодтарды А4-ке басып шығару</Link>
        </div>
      </Modal>
    </div>
  )
}
