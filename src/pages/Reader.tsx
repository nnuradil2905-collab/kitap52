import ePub, { type Rendition } from 'epubjs'
import { ArrowLeft, Bookmark, ChevronLeft, ChevronRight, Minus, Moon, Plus, Sun } from 'lucide-react'
import * as pdfjs from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Empty, LoginPrompt, Modal } from '../components/ui'
import { db, fileUrl } from '../lib/api'
import { useApp } from '../lib/store'
import type { ShelfRow } from '../lib/types'

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker

export default function Reader() {
  const { id } = useParams()
  const { booksById, profile, toast } = useApp()
  const book = booksById.get(id!)
  const nav = useNavigate()
  const [night, setNight] = useState(() => localStorage.getItem('k52-reader-night') === '1')
  const [font, setFont] = useState(() => +(localStorage.getItem('k52-reader-font') ?? 100))
  const [shelf, setShelf] = useState<ShelfRow | null>(null)
  const [loc, setLoc] = useState<string>('')
  const [progress, setProgress] = useState(0)
  const [marks, setMarks] = useState(false)
  const [error, setError] = useState('')
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const rend = useRef<Rendition | null>(null)
  const pdf = useRef<pdfjs.PDFDocumentProxy | null>(null)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(0)

  useEffect(() => { localStorage.setItem('k52-reader-night', night ? '1' : '0'); localStorage.setItem('k52-reader-font', String(font)) }, [night, font])

  // Соңғы оқылған орынды жүктеу
  useEffect(() => {
    if (!profile || !book) return
    db.list<ShelfRow>('shelf', { eq: { user_id: profile.id, book_id: book.id } }).then((r) => setShelf(r[0] ?? null)).catch(() => setShelf(null))
  }, [profile?.id, book?.id])

  const save = useCallback(async (location: string, pct: number) => {
    if (!profile || !book) return
    const row = { user_id: profile.id, book_id: book.id, status: shelf?.status === 'read' ? 'read' : 'reading', favorite: shelf?.favorite ?? false,
      progress: Math.round(pct), last_location: location, bookmarks: shelf?.bookmarks ?? [], updated_at: new Date().toISOString() }
    localStorage.setItem(`k52-loc-${book.id}`, location)
    try { await db.upsert('shelf', row, ['user_id', 'book_id']) } catch { /* интернетсіз — localStorage-та сақталды */ }
  }, [profile, book, shelf])

  // Файлды ашу
  useEffect(() => {
    if (!book?.ebook_url || !book.ebook_permitted || !host.current) return
    let destroyed = false
    const start = shelf?.last_location ?? localStorage.getItem(`k52-loc-${book.id}`) ?? undefined
    ;(async () => {
      try {
        const url = await fileUrl(book.ebook_url!)
        const buf = await (await fetch(url)).arrayBuffer()
        if (destroyed) return
        if (book.ebook_format === 'epub') {
          const b = ePub(buf as any)
          const r = b.renderTo(host.current!, { width: '100%', height: '100%', flow: 'paginated', spread: 'none' })
          rend.current = r
          r.themes.register('night', { body: { background: '#0b1020 !important', color: '#e2e8f0 !important' }, a: { color: '#4cc9f0 !important' } })
          r.themes.register('day', { body: { background: '#fffdf7 !important', color: '#1e293b !important' } })
          r.themes.select(night ? 'night' : 'day'); r.themes.fontSize(font + '%')
          await r.display(start)
          b.ready.then(() => b.locations.generate(1200)).then(() => {
            r.on('relocated', (l: any) => { const p = b.locations.percentageFromCfi(l.start.cfi) * 100; setProgress(p); setLoc(l.start.cfi); save(l.start.cfi, p) })
          })
        } else {
          const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise
          if (destroyed) return
          pdf.current = doc; setPages(doc.numPages)
          setPage(Math.min(doc.numPages, Math.max(1, Number(start) || 1)))
        }
      } catch (e: any) { setError('Файлды ашу мүмкін болмады: ' + (e?.message ?? e)) }
    })()
    return () => { destroyed = true; rend.current?.destroy(); rend.current = null; pdf.current?.cleanup?.(); pdf.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book?.id, shelf === null ? 'none' : 'loaded'])

  useEffect(() => { rend.current?.themes.select(night ? 'night' : 'day') }, [night])
  useEffect(() => { rend.current?.themes.fontSize(font + '%') }, [font])

  // PDF бетін салу
  useEffect(() => {
    const doc = pdf.current; if (!doc || !canvas.current) return
    let task: any
    doc.getPage(page).then((pg) => {
      const w = Math.min(host.current!.clientWidth, 1000)
      const base = pg.getViewport({ scale: 1 })
      const vp = pg.getViewport({ scale: (w / base.width) * (font / 100) * devicePixelRatio })
      const c = canvas.current!; c.width = vp.width; c.height = vp.height; c.style.width = vp.width / devicePixelRatio + 'px'
      task = pg.render({ canvas: c, canvasContext: c.getContext('2d')!, viewport: vp } as any)
    })
    host.current?.scrollTo({ top: 0 })
    setLoc(String(page)); setProgress((page / Math.max(1, pages)) * 100)
    if (pages) save(String(page), (page / pages) * 100)
    return () => task?.cancel?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pages, font])

  const next = () => (rend.current ? rend.current.next() : setPage((p) => Math.min(pages, p + 1)))
  const prev = () => (rend.current ? rend.current.prev() : setPage((p) => Math.max(1, p - 1)))
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev() }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  })

  async function addMark() {
    if (!profile || !book) return toast('Бетбелгі үшін жүйеге кіріңіз', 'err')
    const label = rend.current ? `${Math.round(progress)}%` : `${page}-бет`
    const bookmarks = [...(shelf?.bookmarks ?? []), { loc, label }]
    const row = { user_id: profile.id, book_id: book.id, status: shelf?.status ?? 'reading', favorite: shelf?.favorite ?? false, progress: Math.round(progress), last_location: loc, bookmarks }
    await db.upsert('shelf', row, ['user_id', 'book_id']); setShelf(row as ShelfRow); toast('Бетбелгі қойылды: ' + label)
  }
  function go(l: string) { setMarks(false); if (rend.current) rend.current.display(l); else setPage(Number(l)) }

  if (!book) return <Empty text="Кітап табылмады." />
  if (!book.ebook_url || !book.ebook_permitted) return <Empty emoji="🔒" text="Бұл кітаптың электронды нұсқасы жоқ немесе оны онлайн оқуға құқықтық рұқсат белгіленбеген." />
  if (!profile) return <LoginPrompt text="Онлайн оқу және соңғы оқылған орынды сақтау үшін жүйеге кіріңіз." />

  return (
    <div className={`rounded-3xl overflow-hidden ${night ? 'bg-[#0b1020] text-slate-200' : 'bg-[#fffdf7] text-slate-800'} border border-slate-200/50 dark:border-white/10`}>
      <div className="flex flex-wrap items-center gap-2 p-3 border-b border-slate-300/30">
        <button className="btn-ghost !p-2" onClick={() => nav(`/book/${book.id}`)}><ArrowLeft size={16} /></button>
        <div className="font-bold truncate flex-1 min-w-[120px]">{book.title}</div>
        <button className="btn-ghost !p-2" onClick={() => setFont((f) => Math.max(70, f - 10))} title="Қаріпті кішірейту"><Minus size={16} /></button>
        <span className="text-sm w-12 text-center">{font}%</span>
        <button className="btn-ghost !p-2" onClick={() => setFont((f) => Math.min(200, f + 10))} title="Қаріпті үлкейту"><Plus size={16} /></button>
        <button className="btn-ghost !p-2" onClick={() => setNight(!night)} title="Түнгі режим">{night ? <Sun size={16} /> : <Moon size={16} />}</button>
        <button className="btn-ghost !p-2" onClick={addMark} title="Бетбелгі қою"><Bookmark size={16} /></button>
        <button className="btn-ghost text-sm !py-2" onClick={() => setMarks(true)}>Бетбелгілер ({shelf?.bookmarks?.length ?? 0})</button>
      </div>
      {error ? <div className="p-10 text-center text-rose-500">{error}</div> : (
        <div className="relative">
          <div ref={host} className={`h-[75vh] overflow-auto flex justify-center ${pdf.current || book.ebook_format === 'pdf' ? 'items-start p-4' : ''}`} style={night && book.ebook_format === 'pdf' ? { filter: 'invert(.9) hue-rotate(180deg)' } : undefined}>
            {book.ebook_format === 'pdf' && <canvas ref={canvas} className="shadow-xl" />}
          </div>
          <button onClick={prev} className="absolute left-2 top-1/2 -translate-y-1/2 btn-ghost !p-3 !rounded-full" aria-label="Алдыңғы бет"><ChevronLeft /></button>
          <button onClick={next} className="absolute right-2 top-1/2 -translate-y-1/2 btn-ghost !p-3 !rounded-full" aria-label="Келесі бет"><ChevronRight /></button>
        </div>
      )}
      <div className="p-3 flex items-center gap-3 text-sm">
        <div className="flex-1 h-2 rounded-full bg-slate-300/40 overflow-hidden"><div className="h-full bg-gradient-to-r from-sky2-400 to-emerald2-400" style={{ width: progress + '%' }} /></div>
        <span>{book.ebook_format === 'pdf' ? `${page} / ${pages}` : `${Math.round(progress)}%`}</span>
      </div>
      <Modal open={marks} onClose={() => setMarks(false)} title="Бетбелгілер">
        {(shelf?.bookmarks ?? []).length === 0 ? <p className="text-slate-500">Бетбелгі жоқ.</p> : shelf!.bookmarks.map((m, i) => (
          <button key={i} onClick={() => go(m.loc)} className="btn-ghost w-full justify-start mb-2">🔖 {m.label}</button>
        ))}
      </Modal>
    </div>
  )
}
