import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { auth, db, MODE, local } from './api'
import type { Book, ClassRow, Profile } from './types'

type Toast = { id: number; text: string; kind: 'ok' | 'err' | 'info' }
interface Ctx {
  profile: Profile | null; ready: boolean; refreshProfile: () => Promise<void>
  books: Book[]; booksById: Map<string, Book>; reloadBooks: () => Promise<void>
  classes: ClassRow[]; reloadClasses: () => Promise<void>
  dark: boolean; setDark: (v: boolean) => void; lowPower: boolean; setLowPower: (v: boolean) => void
  toast: (text: string, kind?: Toast['kind']) => void
  school: { name: string; logo: string | null; theme: string; loan_days: number }; reloadSettings: () => Promise<void>
}
const C = createContext<Ctx>(null!)
export const useApp = () => useContext(C)

function detectLowPower() {
  const n = navigator as any
  return (n.hardwareConcurrency && n.hardwareConcurrency <= 2) || (n.deviceMemory && n.deviceMemory <= 2) || matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [ready, setReady] = useState(false)
  const [books, setBooks] = useState<Book[]>([])
  const [classes, setClasses] = useState<ClassRow[]>([])
  const [dark, setDarkS] = useState(() => (localStorage.getItem('k52-dark') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? '1' : '0')) === '1')
  const [lowPower, setLowPowerS] = useState(() => localStorage.getItem('k52-low') ? localStorage.getItem('k52-low') === '1' : !!detectLowPower())
  const [toasts, setToasts] = useState<Toast[]>([])
  const [school, setSchool] = useState({ name: '№52 Б.Аралбаев атындағы орта мектеп', logo: null as string | null, theme: 'default', loan_days: 14 })

  const toast = useCallback((text: string, kind: Toast['kind'] = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, text, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200)
  }, [])
  const refreshProfile = useCallback(async () => { try { setProfile(await auth.profile()) } catch { setProfile(null) } }, [])
  const reloadBooks = useCallback(async () => {
    try {
      const b = await db.list<Book>('books', { order: ['title', true] })
      setBooks(b); localStorage.setItem('k52-books-cache', JSON.stringify(b))
    } catch { const c = localStorage.getItem('k52-books-cache'); if (c) setBooks(JSON.parse(c)) }
  }, [])
  const reloadClasses = useCallback(async () => { try { setClasses(await db.list<ClassRow>('classes', { order: ['grade', true] })) } catch { /* кірмеген */ } }, [])
  const reloadSettings = useCallback(async () => {
    try { const s = await db.list<{ key: string; value: any }>('settings', { eq: { key: 'school' } }); if (s[0]) setSchool((o) => ({ ...o, ...s[0].value })) } catch { /* */ }
  }, [])

  useEffect(() => {
    (async () => { await Promise.all([refreshProfile(), reloadBooks(), reloadSettings()]); setReady(true) })()
    const off = auth.onChange(() => { refreshProfile(); reloadClasses() })
    return () => { off() }
  }, [refreshProfile, reloadBooks, reloadSettings, reloadClasses])
  useEffect(() => { if (profile) reloadClasses() }, [profile?.id, reloadClasses])
  useEffect(() => { if (MODE === 'local') return local.onLocalChange(() => { reloadBooks() }) as any }, [reloadBooks])

  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.setItem('k52-dark', dark ? '1' : '0') }, [dark])
  useEffect(() => { document.documentElement.classList.toggle('reduce-motion', lowPower); localStorage.setItem('k52-low', lowPower ? '1' : '0') }, [lowPower])
  useEffect(() => { document.documentElement.dataset.theme = school.theme }, [school.theme])

  const booksById = useMemo(() => new Map(books.map((b) => [b.id, b])), [books])
  const value: Ctx = { profile, ready, refreshProfile, books, booksById, reloadBooks, classes, reloadClasses, dark, setDark: setDarkS, lowPower, setLowPower: setLowPowerS, toast, school, reloadSettings }
  return (
    <C.Provider value={value}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 no-print" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`glass rounded-2xl px-4 py-3 text-sm font-semibold max-w-sm shadow-lg ${t.kind === 'err' ? 'border-rose-400 text-rose-600 dark:text-rose-300' : t.kind === 'info' ? 'text-navy-700 dark:text-sky2-400' : 'text-emerald2-600 dark:text-emerald2-400'}`}>
            {t.kind === 'err' ? '⚠️ ' : t.kind === 'ok' ? '✅ ' : 'ℹ️ '}{t.text}
          </div>
        ))}
      </div>
    </C.Provider>
  )
}

/** Асинхронды әрекетті қате хабарламасымен орындау */
export function useAction() {
  const { toast } = useApp()
  const [busy, setBusy] = useState(false)
  const run = useCallback(async <T,>(fn: () => Promise<T>, ok?: string): Promise<T | undefined> => {
    setBusy(true)
    try { const r = await fn(); if (ok) toast(ok); return r } catch (e: any) { toast(e?.message ?? 'Қате', 'err') } finally { setBusy(false) }
  }, [toast])
  return { busy, run }
}

export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []): [T | undefined, () => void, boolean] {
  const [v, setV] = useState<T>()
  const [loading, setL] = useState(true)
  const [n, setN] = useState(0)
  useEffect(() => {
    let alive = true; setL(true)
    fn().then((x) => alive && setV(x)).catch((e) => console.warn(e)).finally(() => alive && setL(false))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n])
  return [v, () => setN((x) => x + 1), loading]
}
