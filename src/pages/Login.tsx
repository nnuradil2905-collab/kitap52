import { motion } from 'framer-motion'
import { KeyRound, LogIn } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Owl from '../components/Owl'
import { Field, Modal } from '../components/ui'
import { auth, MODE } from '../lib/api'
import { useAction, useApp } from '../lib/store'

export default function Login({ reset }: { reset?: boolean }) {
  const [login, setLogin] = useState('')
  const [pass, setPass] = useState('')
  const [forgot, setForgot] = useState(false)
  const [email, setEmail] = useState('')
  const [np, setNp] = useState('')
  const { busy, run } = useAction()
  const { refreshProfile } = useApp()
  const nav = useNavigate()

  if (reset) return (
    <div className="max-w-md mx-auto card">
      <h1 className="h2 mb-4">Жаңа құпиясөз</h1>
      <form onSubmit={(e) => { e.preventDefault(); run(async () => { await auth.setNewPassword(np); nav('/cabinet') }, 'Құпиясөз жаңартылды') }}>
        <Field label="Жаңа құпиясөз (кемінде 6 таңба)"><input className="input" type="password" minLength={6} required value={np} onChange={(e) => setNp(e.target.value)} /></Field>
        <button className="btn-primary w-full" disabled={busy}>Сақтау</button>
      </form>
    </div>
  )

  return (
    <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-6 items-center">
      <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="hidden md:flex flex-col items-center text-center">
        <Owl size={240} />
        <h2 className="h2 mt-2">Қош келдің!</h2>
        <p className="text-slate-600 dark:text-slate-300 mt-2">Логин мен құпиясөзді кітапханашыдан немесе сынып жетекшіңнен ал.</p>
      </motion.div>
      <div className="card">
        <h1 className="h2 mb-1">Жүйеге кіру</h1>
        <p className="text-sm text-slate-500 mb-5">Әкімші · Кітапханашы · Мұғалім · Оқушы</p>
        <form onSubmit={(e) => { e.preventDefault(); run(async () => { await auth.signIn(login, pass); await refreshProfile(); nav('/cabinet') }, 'Сәтті кірдіңіз!') }}>
          <Field label="Логин"><input className="input" autoComplete="username" required value={login} onChange={(e) => setLogin(e.target.value)} placeholder="мысалы: aruzhan.5a" /></Field>
          <Field label="Құпиясөз"><input className="input" type="password" autoComplete="current-password" required value={pass} onChange={(e) => setPass(e.target.value)} /></Field>
          <button className="btn-primary w-full !py-3" disabled={busy}><LogIn size={18} />Кіру</button>
        </form>
        <div className="flex flex-wrap justify-between gap-2 mt-4">
          <button className="text-sm text-sky2-500 font-semibold flex items-center gap-1" onClick={() => setForgot(true)}><KeyRound size={14} />Құпиясөзді ұмыттым</button>
          <Link to="/register" className="text-sm text-emerald2-600 dark:text-emerald2-400 font-semibold">🎒 Оқушы ретінде тіркелу →</Link>
        </div>
        {MODE === 'local' && (
          <div className="mt-5 rounded-2xl bg-gold-400/15 p-3 text-xs leading-relaxed">
            <b>Жергілікті (демо) режим.</b> Бастапқы әкімші: <code>admin</code> / <code>admin52</code> — кіргеннен кейін құпиясөзді міндетті түрде ауыстырыңыз.
            Әкімші кабинетінде «Демо деректерді қосу» батырмасы сынақ есептік жазбаларын жасайды: <code>kitaphana / kitap52</code>, <code>mugalim / mugalim52</code>, <code>oqushi / oqushi52</code>.
          </div>
        )}
      </div>
      <Modal open={forgot} onClose={() => setForgot(false)} title="Құпиясөзді қалпына келтіру">
        <p className="text-sm mb-3">Оқушылардың құпиясөзін <b>кітапханашы</b> немесе <b>әкімші</b> өз кабинетінен бірден жаңарта алады — соларға хабарласыңыз.</p>
        {MODE === 'supabase' && <form onSubmit={(e) => { e.preventDefault(); run(() => auth.requestReset(email), 'Хат жіберілді. Поштаңызды тексеріңіз.') }}>
          <p className="text-sm text-slate-500 mb-2">Логиніңіз email болса (әдетте қызметкерлер), қалпына келтіру сілтемесін поштаға аласыз:</p>
          <Field label="Email"><input type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <button className="btn-primary w-full" disabled={busy}>Сілтеме жіберу</button>
        </form>}
      </Modal>
    </div>
  )
}
