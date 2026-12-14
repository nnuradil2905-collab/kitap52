import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { fileUrl } from '../lib/api'
import { useApp } from '../lib/store'
import type { Book, Role } from '../lib/types'
import { coverColors, qrDataUrl } from '../lib/util'

export function Logo({ size = 40, withText = true }: { size?: number; withText?: boolean }) {
  const { school } = useApp()
  return (
    <span className="inline-flex items-center gap-2.5">
      <img src={school.logo || 'logo.svg'} alt="KITAP 52" width={size} height={size} className="rounded-xl shadow-glow" />
      {withText && (
        <span className="leading-tight">
          <span className="block font-display font-extrabold text-lg tracking-wide">KITAP <span className="text-gold-500">52</span></span>
          <span className="block text-[10px] uppercase tracking-[.18em] text-slate-500 dark:text-slate-400">SMART кітапхана</span>
        </span>
      )}
    </span>
  )
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-navy-950/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="dialog" aria-modal className={`glass bg-white/90 dark:bg-navy-900/90 w-full ${wide ? 'sm:max-w-4xl' : 'sm:max-w-lg'} max-h-[92vh] overflow-auto rounded-t-3xl sm:rounded-3xl p-5 sm:p-6`}
            initial={{ y: 40, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 40, opacity: 0 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4 mb-4">
              <h3 className="font-display text-xl font-bold">{title}</h3>
              <button className="btn-ghost !p-2" onClick={onClose} aria-label="Жабу"><X size={18} /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function useFileUrl(u: string | null | undefined) {
  const [v, setV] = useState<string | null>(null)
  useEffect(() => { let a = true; if (!u) setV(null); else fileUrl(u).then((x) => a && setV(x)).catch(() => a && setV(null)); return () => { a = false } }, [u])
  return v
}

export function BookCover({ book, className = '', tilt = true }: { book: Pick<Book, 'title' | 'author' | 'cover_url' | 'category'>; className?: string; tilt?: boolean }) {
  const url = useFileUrl(book.cover_url)
  const [a, b] = coverColors(book.title + book.author)
  return (
    <div className={`relative aspect-[2/3] [perspective:900px] ${className}`}>
      <div className={`${tilt ? 'book3d' : ''} relative w-full h-full rounded-r-xl rounded-l-sm overflow-hidden shadow-[8px_10px_24px_rgba(5,15,38,.35)]`}>
        {url ? <img src={url} alt={book.title} className="w-full h-full object-cover" loading="lazy" /> : (
          <div className="w-full h-full p-3 flex flex-col justify-between text-white ornament-bg" style={{ background: `linear-gradient(150deg, ${a}, ${b})` }}>
            <span className="text-[9px] uppercase tracking-widest opacity-80">{book.category}</span>
            <span className="font-serif font-bold leading-tight text-[clamp(11px,1.6vw,16px)] drop-shadow">{book.title}</span>
            <span className="text-[10px] opacity-90">{book.author}</span>
          </div>
        )}
        <div className="absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-black/35 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/0 to-white/25 pointer-events-none" />
      </div>
    </div>
  )
}

export function Stat({ icon, label, value, accent = 'sky' }: { icon: ReactNode; label: string; value: ReactNode; accent?: 'sky' | 'gold' | 'emerald' | 'violet' }) {
  const col = { sky: 'from-sky2-400/30 text-navy-700 dark:text-sky2-400', gold: 'from-gold-400/30 text-gold-500', emerald: 'from-emerald2-400/30 text-emerald2-600 dark:text-emerald2-400', violet: 'from-violet-400/30 text-violet-600 dark:text-violet-300' }[accent]
  return (
    <motion.div whileHover={{ y: -4 }} className="card relative overflow-hidden">
      <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full bg-gradient-to-br ${col} to-transparent blur-xl`} />
      <div className={`mb-2 ${col.split(' ').slice(1).join(' ')}`}>{icon}</div>
      <div className="font-display text-2xl md:text-3xl font-extrabold truncate">{value}</div>
      <div className="text-xs md:text-sm text-slate-500 dark:text-slate-400 font-medium">{label}</div>
    </motion.div>
  )
}

export function PageHeader({ emoji, title, subtitle, children }: { emoji: string; title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
      <div>
        <div className="text-4xl mb-1">{emoji}</div>
        <h1 className="h1">{title}</h1>
        {subtitle && <p className="text-slate-600 dark:text-slate-300 mt-2 max-w-2xl">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}

export function Empty({ text, emoji = '📭', children }: { text: string; emoji?: string; children?: ReactNode }) {
  return <div className="card text-center py-10"><div className="text-5xl mb-3">{emoji}</div><p className="text-slate-500 dark:text-slate-400">{text}</p>{children && <div className="mt-4">{children}</div>}</div>
}

export function Qr({ text, size = 160, className = '' }: { text: string; size?: number; className?: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => { qrDataUrl(text, size * 2).then(setSrc) }, [text, size])
  return src ? <img src={src} width={size} height={size} alt="QR-код" className={`rounded-xl bg-white p-1 ${className}`} /> : <div style={{ width: size, height: size }} className="rounded-xl bg-white/50 animate-pulse" />
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string; icon?: ReactNode }[] }) {
  return (
    <div className="flex gap-1 overflow-x-auto pb-1 mb-5 no-print">
      {items.map((it) => (
        <button key={it.id} onClick={() => onChange(it.id)}
          className={`btn whitespace-nowrap !py-2 text-sm ${value === it.id ? 'bg-navy-800 text-white dark:bg-sky2-500 dark:text-navy-950 shadow-glow' : 'bg-white/50 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10'}`}>
          {it.icon}{it.label}
        </button>
      ))}
    </div>
  )
}

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { profile, ready } = useApp()
  if (!ready) return <Loader />
  if (!profile) return <Navigate to="/login" replace />
  if (!roles.includes(profile.role)) return <Empty emoji="🔒" text="Бұл бөлімге қолжетімділігіңіз жоқ." />
  return <>{children}</>
}

export function Loader({ text = 'Жүктелуде…' }: { text?: string }) {
  return <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-500"><div className="w-10 h-10 rounded-full border-4 border-sky2-400 border-t-transparent animate-spin" />{text}</div>
}

export function LoginPrompt({ text = 'Бұл мүмкіндікті пайдалану үшін жүйеге кіріңіз.' }: { text?: string }) {
  return <Empty emoji="🔐" text={text}><Link to="/login" className="btn-primary">Жүйеге кіру</Link></Empty>
}

export function Progress({ value, className = '', color = 'from-sky2-400 to-emerald2-400' }: { value: number; className?: string; color?: string }) {
  return <div className={`h-2.5 rounded-full bg-slate-200/70 dark:bg-white/10 overflow-hidden ${className}`}><motion.div className={`h-full rounded-full bg-gradient-to-r ${color}`} initial={{ width: 0 }} animate={{ width: `${Math.min(100, Math.max(0, value))}%` }} transition={{ duration: 0.8 }} /></div>
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block mb-3"><span className="label">{label}</span>{children}</label>
}
