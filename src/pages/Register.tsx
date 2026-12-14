import { motion } from 'framer-motion'
import { Eye, EyeOff, UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Owl from '../components/Owl'
import { Empty, Field, Loader } from '../components/ui'
import { register } from '../lib/api'
import { useAction, useApp } from '../lib/store'

// Қазақ/орыс әріптерін логинге ыңғайлы латынға аудару (тек ұсыныс ретінде)
const TR: Record<string, string> = { а: 'a', ә: 'a', б: 'b', в: 'v', г: 'g', ғ: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', қ: 'q', л: 'l', м: 'm', н: 'n', ң: 'n', о: 'o', ө: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ұ: 'u', ү: 'u', ф: 'f', х: 'h', һ: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'y', і: 'i', ь: '', э: 'e', ю: 'iu', я: 'ia' }
const latin = (s: string) => s.toLowerCase().split('').map((c) => TR[c] ?? c).join('').replace(/[^a-z0-9]/g, '')

export default function Register() {
  const { profile, refreshProfile } = useApp()
  const nav = useNavigate()
  const [classes, setClasses] = useState<{ id: string; name: string }[] | null>(null)
  const [closed, setClosed] = useState('')
  const [f, setF] = useState({ code: '', full_name: '', class_id: '', login: '', password: '', password2: '' })
  const [touchedLogin, setTouchedLogin] = useState(false)
  const [show, setShow] = useState(false)
  const { busy, run } = useAction()

  useEffect(() => { register.classes().then(setClasses).catch((e) => setClosed(e.message)) }, [])

  // Аты мен сыныбынан логин ұсыну: aruzhan.5a
  useEffect(() => {
    if (touchedLogin) return
    const first = f.full_name.trim().split(/\s+/)[1] ?? ''
    const cls = classes?.find((c) => c.id === f.class_id)?.name.replace(/[^0-9A-Za-zА-Яа-яӘәҒғҚқҢңӨөҰұҮүІіҺһ]/g, '') ?? ''
    if (first) setF((x) => ({ ...x, login: latin(first) + (cls ? '.' + latin(cls) : '') }))
  }, [f.full_name, f.class_id, classes, touchedLogin])

  if (profile) return <Empty emoji="✅" text={`Сіз жүйеге кіріп тұрсыз: ${profile.full_name}`}><Link to="/cabinet" className="btn-primary">Жеке кабинет</Link></Empty>
  if (closed) return <Empty emoji="🔒" text={closed}><Link to="/login" className="btn-primary">Кіру бетіне</Link></Empty>
  if (!classes) return <Loader />

  const mismatch = f.password2 && f.password !== f.password2

  return (
    <div className="max-w-4xl mx-auto grid md:grid-cols-[1fr_1.2fr] gap-6 items-center">
      <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="hidden md:flex flex-col items-center text-center">
        <Owl size={220} />
        <h2 className="h2 mt-2">KITAP 52-ге қош келдің!</h2>
        <p className="text-slate-600 dark:text-slate-300 mt-2">Тіркеліп, кітап оқы, тест тапсыр, ұпай жина және өз білім ағашыңды өсір 🌱</p>
      </motion.div>
      <div className="card">
        <h1 className="h2 mb-1">🎒 Оқушыны тіркеу</h1>
        <p className="text-sm text-slate-500 mb-5">Тіркеу кодын сынып жетекшіңнен немесе кітапханашыдан ал.</p>
        {!classes.length ? (
          <p className="text-sm rounded-2xl bg-gold-400/15 p-3">Әкімші әлі сыныптарды қоспаған. Сәл кейінірек қайталап көр немесе кітапханашыға хабарлас.</p>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); if (mismatch) return; run(async () => { await register.submit(f); await refreshProfile(); nav('/cabinet') }, 'Тіркелдің! Жеке кабинетіңе қош келдің 🎉') }}>
            <Field label="Мектептің тіркеу коды"><input className="input uppercase tracking-widest font-mono" required value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="мысалы: K52ABC" autoComplete="off" /></Field>
            <Field label="Тегің мен атың"><input className="input" required minLength={3} value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} placeholder="Сейітова Аружан" autoComplete="name" /></Field>
            <Field label="Сыныбың"><select className="input" required value={f.class_id} onChange={(e) => setF({ ...f, class_id: e.target.value })}><option value="">— таңда —</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <Field label="Логин (латын әріптері, сандар, . _ -)">
              <input className="input font-mono" required pattern="[a-z0-9._\-]{3,32}" title="3–32 таңба: латын әріптері, сандар, . _ -" value={f.login}
                onChange={(e) => { setTouchedLogin(true); setF({ ...f, login: e.target.value.toLowerCase() }) }} autoComplete="username" />
            </Field>
            <div className="grid sm:grid-cols-2 gap-2">
              <Field label="Құпиясөз (кемінде 6 таңба)">
                <div className="relative"><input className="input pr-10" type={show ? 'text' : 'password'} required minLength={6} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" />
                  <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" onClick={() => setShow(!show)} aria-label="Құпиясөзді көрсету">{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
              </Field>
              <Field label="Құпиясөзді қайтала"><input className={`input ${mismatch ? '!ring-2 !ring-rose-400' : ''}`} type={show ? 'text' : 'password'} required value={f.password2} onChange={(e) => setF({ ...f, password2: e.target.value })} autoComplete="new-password" /></Field>
            </div>
            {mismatch && <p className="text-sm text-rose-500 -mt-2 mb-2">Құпиясөздер сәйкес емес</p>}
            <p className="text-xs text-slate-500 mb-3">Логин мен құпиясөзді есіңде сақта немесе дәптеріңе жазып қой. Атың рейтинг пен мектеп экранында ата-анаңның келісімімен ғана көрсетіледі.</p>
            <button className="btn-emerald w-full !py-3" disabled={busy || !!mismatch}><UserPlus size={18} />Тіркелу</button>
          </form>
        )}
        <p className="text-sm text-center mt-4">Тіркелгенсің бе? <Link to="/login" className="text-sky2-500 font-semibold">Кіру</Link></p>
      </div>
    </div>
  )
}
