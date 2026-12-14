import { Float, Html, OrbitControls, Stars } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { motion } from 'framer-motion'
import { Lock } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookCover, Modal, PageHeader, Progress } from '../components/ui'
import { WORLDS } from '../data/seed'
import { db, rpc } from '../lib/api'
import { useApp, useLoad } from '../lib/store'
import type { QuizAttempt } from '../lib/types'

const WORLD_CATS: Record<string, string[]> = {
  fairy: ['Ертегілер', 'Балалар әдебиеті'], orda: ['Қазақ әдебиеті'], detective: ['Детектив'], poetry: ['Поэзия'], history: ['Тарих'],
  science: ['Ғылым және техника', 'Жасанды интеллект және IT', 'Энциклопедия'], space: ['Фантастика'], wisdom: ['Әлем әдебиеті', 'Психология'],
}
type W = (typeof WORLDS)[number]

function Island({ w, i, locked, onPick }: { w: W; i: number; locked: boolean; onPick: () => void }) {
  const ang = (i / WORLDS.length) * Math.PI * 2
  const [hov, setHov] = useState(false)
  return (
    <Float speed={1.5} floatIntensity={0.6} rotationIntensity={0.1}>
      <group position={[Math.cos(ang) * 7, Math.sin(i) * 0.6, Math.sin(ang) * 7]} onClick={(e) => { e.stopPropagation(); onPick() }}
        onPointerOver={() => { setHov(true); document.body.style.cursor = 'pointer' }} onPointerOut={() => { setHov(false); document.body.style.cursor = '' }} scale={hov ? 1.12 : 1}>
        <mesh><cylinderGeometry args={[1.6, 0.9, 0.9, 7]} /><meshStandardMaterial color={locked ? '#475569' : '#8b5a2b'} flatShading /></mesh>
        <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[1.62, 1.62, 0.12, 7]} /><meshStandardMaterial color={locked ? '#94a3b8' : w.color} emissive={locked ? '#000' : w.color} emissiveIntensity={hov ? 0.5 : 0.15} flatShading /></mesh>
        <mesh position={[0, 1.2, 0]}><coneGeometry args={[0.6, 1.3, 6]} /><meshStandardMaterial color={locked ? '#64748b' : '#f8fafc'} flatShading /></mesh>
        <Html position={[0, 2.4, 0]} center distanceFactor={10}>
          <div className={`text-center whitespace-nowrap px-3 py-1.5 rounded-2xl font-bold text-sm ${locked ? 'bg-slate-700/90 text-slate-300' : 'bg-white/95 text-navy-900 shadow-lg'}`}>
            <span className="text-xl mr-1">{locked ? '🔒' : w.emoji}</span>{w.name}
          </div>
        </Html>
      </group>
    </Float>
  )
}

export default function Kitapverse() {
  const { profile, books, lowPower } = useApp()
  const [quizzes] = useLoad(() => rpc<{ id: string; title: string; book_id: string | null; world: string | null; level: number; count: number }[]>('list_quizzes'), [])
  const [attempts] = useLoad(async () => profile ? db.list<QuizAttempt>('quiz_attempts', { eq: { user_id: profile.id } }) : [], [profile?.id])
  const [open, setOpen] = useState<W | null>(null)
  const [locked, setLocked] = useState<W | null>(null)
  const xp = profile?.xp ?? 0
  const passed = new Set((attempts ?? []).filter((a) => a.passed).map((a) => a.quiz_id))
  const isLocked = (w: W) => xp < w.needXp

  function pick(w: W) { if (isLocked(w)) setLocked(w); else setOpen(w) }
  const wq = open ? (quizzes ?? []).filter((q) => q.world === open.id).sort((a, b) => a.level - b.level) : []
  const done = wq.filter((q) => passed.has(q.id)).length
  const level = wq.length ? Math.floor((done / wq.length) * 3) + 1 : 1

  return (
    <div>
      <PageHeader emoji="🌌" title="Kitapverse — кітаптар әлемі" subtitle="Ойын түріндегі әлемдер картасы. Тапсырма орындап, XP жинап, жаңа әлемдердің құлпын аш!" >
        <span className="chip !text-sm">⭐ Сенің XP: {xp}</span>
      </PageHeader>
      <div className="h-[62vh] rounded-3xl overflow-hidden bg-gradient-to-b from-indigo-950 to-navy-950 relative">
        <Canvas camera={{ position: [0, 9, 14], fov: 50 }} dpr={lowPower ? 1 : [1, 1.5]}>
          <color attach="background" args={['#0b0f2e']} />
          <Stars radius={50} depth={40} count={lowPower ? 600 : 2500} factor={4} fade speed={1} />
          <ambientLight intensity={0.6} /><pointLight position={[0, 10, 0]} intensity={80} color="#ffe08a" />
          <mesh><sphereGeometry args={[1.4, 32, 32]} /><meshStandardMaterial color="#f5c542" emissive="#f5c542" emissiveIntensity={0.8} /></mesh>
          <Html position={[0, 2.1, 0]} center><div className="text-white font-display font-extrabold text-lg whitespace-nowrap drop-shadow">📖 KITAP 52</div></Html>
          {WORLDS.map((w, i) => <Island key={w.id} w={w} i={i} locked={isLocked(w)} onPick={() => pick(w)} />)}
          <OrbitControls enablePan={false} minDistance={6} maxDistance={24} autoRotate={!lowPower} autoRotateSpeed={0.4} />
        </Canvas>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
        {WORLDS.map((w) => {
          const q = (quizzes ?? []).filter((x) => x.world === w.id); const d = q.filter((x) => passed.has(x.id)).length
          return (
            <motion.button whileHover={{ y: -3 }} key={w.id} onClick={() => pick(w)} className={`card text-left ${isLocked(w) ? 'opacity-60' : ''}`}>
              <div className="flex justify-between"><span className="text-3xl">{w.emoji}</span>{isLocked(w) && <Lock size={16} />}</div>
              <div className="font-bold mt-1 leading-tight">{w.name}</div>
              <Progress value={q.length ? (d / q.length) * 100 : 0} className="mt-2" />
              <div className="text-xs text-slate-500 mt-1">{isLocked(w) ? `Ашылуға ${w.needXp} XP керек` : `${d}/${q.length} тапсырма`}</div>
            </motion.button>
          )
        })}
      </div>

      <Modal open={!!locked} onClose={() => setLocked(null)} title={`🔒 ${locked?.name}`}>
        <p>Бұл әлем <b>{locked?.needXp} XP</b> жинағанда ашылады. Сенде қазір <b>{xp} XP</b>.</p>
        <p className="text-sm text-slate-500 mt-2">Кітап оқып, тест тапсыр, пікір жаз, күнделік толтыр — ұпай жина!</p>
      </Modal>
      <Modal open={!!open} onClose={() => setOpen(null)} title={`${open?.emoji} ${open?.name}`} wide>
        {open && <div className="space-y-5">
          <p className="text-slate-600 dark:text-slate-300">{open.desc}</p>
          <div className="flex items-center gap-3"><span className="chip !text-sm">Деңгей {level} / 3</span><Progress value={wq.length ? (done / wq.length) * 100 : 0} className="flex-1" /><span className="text-sm">{done}/{wq.length}</span></div>
          <div>
            <h3 className="font-bold mb-2">🧩 Тапсырмалар мен викториналар</h3>
            {!profile && <p className="text-sm text-slate-500 mb-2"><Link to="/login" className="text-sky2-500">Кіріп</Link>, прогресіңді сақта.</p>}
            <div className="grid sm:grid-cols-2 gap-2">
              {wq.map((q) => (
                <Link key={q.id} to={`/quiz/${q.id}`} className={`rounded-2xl p-3 flex justify-between items-center ${passed.has(q.id) ? 'bg-emerald2-400/20' : 'bg-sky2-400/10 hover:bg-sky2-400/20'}`}>
                  <span><span className="text-xs text-slate-500">{q.level}-деңгей</span><br /><b>{q.title}</b></span><span>{passed.has(q.id) ? '✅' : '▶️'}</span>
                </Link>
              ))}
              {!wq.length && <p className="text-sm text-slate-500">Бұл әлемге тапсырмалар жақында қосылады.</p>}
            </div>
          </div>
          <div>
            <h3 className="font-bold mb-2">📚 Осы әлемнің кітаптары</h3>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {books.filter((b) => WORLD_CATS[open.id]?.includes(b.category) && !b.archived).slice(0, 20).map((b) => (
                <Link key={b.id} to={`/book/${b.id}`} className="w-24 shrink-0"><BookCover book={b} /><div className="text-xs mt-1 line-clamp-2">{b.title}</div></Link>
              ))}
            </div>
          </div>
        </div>}
      </Modal>
    </div>
  )
}
