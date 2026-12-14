import { ArrowLeft, Printer } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Qr } from '../components/ui'
import { CATEGORIES } from '../data/seed'
import { useApp } from '../lib/store'
import { appUrl } from '../lib/util'

/** Кітап QR-кодтарын А4 парағына бірнешеуден орналастырып басып шығару */
export default function QrPrint() {
  const { books } = useApp()
  const nav = useNavigate()
  const [cat, setCat] = useState('')
  const [cols, setCols] = useState(4)
  const [q, setQ] = useState('')
  const list = useMemo(() => books.filter((b) => !b.archived && (!cat || b.category === cat) && b.title.toLowerCase().includes(q.toLowerCase())), [books, cat, q])
  return (
    <div className="bg-white text-navy-900 min-h-screen p-4">
      <div className="no-print flex flex-wrap gap-2 mb-4 items-center">
        <button className="btn-ghost" onClick={() => nav(-1)}><ArrowLeft size={16} />Артқа</button>
        <select className="input !w-auto" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Барлық санат</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <input className="input !w-56" placeholder="Іздеу…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input !w-auto" value={cols} onChange={(e) => setCols(+e.target.value)}>{[3, 4, 5].map((n) => <option key={n} value={n}>Қатарда {n}</option>)}</select>
        <button className="btn-primary" onClick={() => print()}><Printer size={16} />Басып шығару ({list.length})</button>
        <span className="text-sm text-slate-500">Кеңес: басып шығару терезесінде «PDF ретінде сақтау» таңдауға болады.</span>
      </div>
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {list.map((b) => (
          <div key={b.id} className="border border-dashed border-slate-400 rounded-lg p-2 flex flex-col items-center text-center break-inside-avoid">
            <Qr text={appUrl(`/book/${b.id}`)} size={cols >= 5 ? 90 : 120} />
            <div className="text-[11px] font-bold leading-tight mt-1">{b.title}</div>
            <div className="text-[10px] text-slate-500">{b.author}</div>
            <div className="text-[9px] text-slate-400">KITAP 52</div>
          </div>
        ))}
      </div>
      <style>{'@page{size:A4;margin:10mm}'}</style>
    </div>
  )
}
