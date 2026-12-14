import { AnimatePresence, motion } from 'framer-motion'
import {
  Award, BookOpen, Bot, Clock, Gift, Globe2, Headphones, Home, Library, LogIn, LogOut, Menu, Moon, Newspaper, Sun, Swords, Trees,
  Trophy, Tv, User, Zap, ZapOff, Bell, X,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { auth, db, MODE } from '../lib/api'
import { useApp } from '../lib/store'
import { ROLE_LABEL, type Notification } from '../lib/types'
import { fmtDateTime } from '../lib/util'
import { Logo, Modal } from './ui'

export const NAV = [
  { to: '/', label: 'Басты бет', icon: Home },
  { to: '/library', label: 'Электронды кітапхана', icon: BookOpen },
  { to: '/virtual', label: 'Виртуалды кітапхана', icon: Library },
  { to: '/zerek', label: 'ЖИ кітапханашы', icon: Bot },
  { to: '/kitapverse', label: 'Кітаптар әлемі', icon: Globe2 },
  { to: '/forest', label: 'Білім орманы', icon: Trees },
  { to: '/battle', label: 'Book Battle', icon: Swords },
  { to: '/months', label: '12 ай — 12 кітап', icon: Clock },
  { to: '/mystery', label: 'Құпия кітап', icon: Gift },
  { to: '/audio', label: 'Аудиокітаптар', icon: Headphones },
  { to: '/rating', label: 'Рейтинг', icon: Trophy },
  { to: '/news', label: 'Жаңалықтар', icon: Newspaper },
  { to: '/cabinet', label: 'Жеке кабинет', icon: User },
]
const BOTTOM = ['/', '/library', '/zerek', '/forest', '/cabinet']

export default function Layout({ children }: { children: ReactNode }) {
  const { profile, dark, setDark, lowPower, setLowPower, toast } = useApp()
  const [open, setOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifs, setNotifs] = useState<Notification[]>([])
  const loc = useLocation()
  const nav = useNavigate()
  useEffect(() => setOpen(false), [loc.pathname])
  useEffect(() => {
    if (!profile) return setNotifs([])
    db.list<Notification>('notifications', { eq: { user_id: profile.id }, order: ['created_at', false], limit: 30 }).then(setNotifs).catch(() => {})
  }, [profile, loc.pathname])
  const unread = notifs.filter((n) => !n.read).length

  const side = (
    <nav className="flex flex-col gap-1">
      {NAV.map(({ to, label, icon: I }) => (
        <NavLink key={to} to={to} end={to === '/'}
          className={({ isActive }) => `flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-gradient-to-r from-navy-800 to-sky2-500 text-white shadow-glow' : 'hover:bg-white/70 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'}`}>
          <I size={18} />{label}
        </NavLink>
      ))}
      <NavLink to="/tv" className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold hover:bg-white/70 dark:hover:bg-white/5 text-slate-500"><Tv size={18} />Smart TV экраны</NavLink>
    </nav>
  )

  return (
    <div className="min-h-screen">
      {MODE === 'local' && (
        <div className="no-print text-center text-xs py-1.5 bg-gold-400/90 text-navy-900 font-semibold">
          Жергілікті режим: деректер тек осы құрылғыда сақталады. Барлық құрылғыда синхрондау үшін Supabase қосыңыз (нұсқаулықта).
        </div>
      )}
      <header className="sticky top-0 z-40 glass !rounded-none border-x-0 border-t-0 no-print">
        <div className="max-w-[1500px] mx-auto flex items-center gap-3 px-3 sm:px-5 h-16">
          <button className="lg:hidden btn-ghost !p-2" onClick={() => setOpen(true)} aria-label="Мәзір"><Menu size={20} /></button>
          <Link to="/" className="shrink-0"><Logo size={38} /></Link>
          <div className="flex-1" />
          <button className="btn-ghost !p-2" title={lowPower ? 'Анимацияларды қосу' : 'Жеңіл режим (әлсіз құрылғыға)'} onClick={() => setLowPower(!lowPower)}>{lowPower ? <ZapOff size={18} /> : <Zap size={18} />}</button>
          <button className="btn-ghost !p-2" title="Күндізгі / түнгі режим" onClick={() => setDark(!dark)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
          {profile && (
            <button className="btn-ghost !p-2 relative" onClick={() => setNotifOpen(true)} aria-label="Хабарламалар">
              <Bell size={18} />{unread > 0 && <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] rounded-full w-5 h-5 grid place-items-center">{unread}</span>}
            </button>
          )}
          {profile ? (
            <div className="flex items-center gap-2">
              <Link to="/cabinet" className="hidden sm:flex items-center gap-2 btn-ghost !py-1.5">
                <span className="text-xl">{profile.avatar}</span>
                <span className="text-left leading-tight"><span className="block text-sm font-bold max-w-[140px] truncate">{profile.full_name}</span><span className="block text-[10px] text-slate-500">{ROLE_LABEL[profile.role]} · {profile.xp} XP</span></span>
              </Link>
              <button className="btn-ghost !p-2" title="Шығу" onClick={async () => { await auth.signOut(); toast('Сау болыңыз!', 'info'); nav('/') }}><LogOut size={18} /></button>
            </div>
          ) : <Link to="/login" className="btn-primary !py-2"><LogIn size={16} />Кіру</Link>}
        </div>
      </header>

      <div className="max-w-[1500px] mx-auto flex gap-6 px-3 sm:px-5">
        <aside className="hidden lg:block w-64 shrink-0 sticky top-20 self-start py-6 no-print">{side}
          <div className="mt-6 text-[11px] text-slate-500 px-3 leading-relaxed">«Кітап оқы. Білім жина. Болашағыңды жаса!»</div>
        </aside>
        <main className="flex-1 min-w-0 py-6 pb-28 lg:pb-10">
          <motion.div key={loc.pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            {children}
          </motion.div>
        </main>
      </div>

      {/* Мобильді төменгі мәзір */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 glass !rounded-none border-x-0 border-b-0 grid grid-cols-5 pb-[env(safe-area-inset-bottom)] no-print">
        {NAV.filter((n) => BOTTOM.includes(n.to)).map(({ to, label, icon: I }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${isActive ? 'text-sky2-500' : 'text-slate-500'}`}>
            <I size={20} />{label.split(' ')[0]}
          </NavLink>
        ))}
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 bg-navy-950/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
            <motion.div className="absolute left-0 top-0 bottom-0 w-72 bg-white dark:bg-navy-900 p-4 overflow-auto" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-4"><Logo size={34} /><button className="btn-ghost !p-2" onClick={() => setOpen(false)}><X size={18} /></button></div>
              {side}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <Modal open={notifOpen} onClose={() => setNotifOpen(false)} title="Хабарламалар">
        {notifs.length === 0 ? <p className="text-slate-500">Хабарлама жоқ.</p> : (
          <div className="space-y-2">
            {notifs.map((n) => (
              <div key={n.id} className={`rounded-2xl p-3 ${n.read ? 'bg-slate-100/60 dark:bg-white/5' : 'bg-sky2-400/15'}`}>
                <div className="font-semibold">{n.title}</div>{n.body && <div className="text-sm text-slate-600 dark:text-slate-300">{n.body}</div>}
                <div className="text-[11px] text-slate-400 mt-1">{fmtDateTime(n.created_at)}</div>
              </div>
            ))}
            <button className="btn-ghost w-full" onClick={async () => { for (const n of notifs.filter((x) => !x.read)) await db.update('notifications', { id: n.id }, { read: true }); setNotifs(notifs.map((n) => ({ ...n, read: true }))) }}>Барлығын оқылды деп белгілеу</button>
          </div>
        )}
      </Modal>
    </div>
  )
}
