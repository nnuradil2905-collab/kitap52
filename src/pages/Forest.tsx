import { OrbitControls, Sky, Stars } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import type { Group } from 'three'
import { Modal, PageHeader, Progress } from '../components/ui'
import { TREE_STAGES } from '../data/seed'
import { rpc } from '../lib/api'
import { useApp, useLoad } from '../lib/store'
import type { ForestTree } from '../lib/types'
import { treeStage } from '../lib/util'

type Season = 'spring' | 'summer' | 'autumn' | 'winter'
const CROWN: Record<Season, string> = { spring: '#5fd38d', summer: '#1f9d55', autumn: '#e8892b', winter: '#9fb7c9' }
const GROUND: Record<Season, string> = { spring: '#6fbf5a', summer: '#4e9a3a', autumn: '#a7803f', winter: '#eef4fb' }

function Tree({ t, season, onPick, pos }: { t: ForestTree; season: Season; onPick: () => void; pos: [number, number, number] }) {
  const st = treeStage(t.books).index
  const crown = useRef<Group>(null)
  const seed = useMemo(() => Math.random() * 10, [])
  useFrame(({ clock }) => { if (crown.current) crown.current.rotation.z = Math.sin(clock.elapsedTime * 1.2 + seed) * 0.04 })
  const gold = st >= 7
  const crownCol = gold ? '#f5c542' : CROWN[season]
  const s = [0.2, 0.25, 0.4, 0.6, 0.85, 1, 1.1, 1.25, 1.6][st]
  return (
    <group position={pos} onClick={(e) => { e.stopPropagation(); onPick() }} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
      {t.is_me && <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.55, 0.7, 32]} /><meshBasicMaterial color="#2ee6a6" /></mesh>}
      {st === 0 && <mesh position={[0, 0.06, 0]}><sphereGeometry args={[0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#6b4423" /></mesh>}
      {st === 1 && <><mesh position={[0, 0.05, 0]}><sphereGeometry args={[0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#6b4423" /></mesh>
        <mesh position={[0, 0.17, 0]}><sphereGeometry args={[0.07, 10, 10]} /><meshStandardMaterial color="#d4a373" /></mesh></>}
      {st === 2 && <group ref={crown}><mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.02, 0.03, 0.4]} /><meshStandardMaterial color="#3f7d20" /></mesh>
        <mesh position={[0.08, 0.38, 0]} rotation={[0, 0, -0.6]}><sphereGeometry args={[0.09, 8, 6]} /><meshStandardMaterial color="#6ee77a" /></mesh>
        <mesh position={[-0.08, 0.38, 0]} rotation={[0, 0, 0.6]}><sphereGeometry args={[0.09, 8, 6]} /><meshStandardMaterial color="#6ee77a" /></mesh></group>}
      {st >= 3 && <>
        <mesh position={[0, s * 0.6, 0]}><cylinderGeometry args={[0.06 * s, 0.11 * s, s * 1.2, 8]} /><meshStandardMaterial color={gold ? '#b8860b' : '#6b4423'} /></mesh>
        <group ref={crown} position={[0, s * 1.35, 0]}>
          <mesh><icosahedronGeometry args={[0.6 * s, 1]} /><meshStandardMaterial color={crownCol} flatShading emissive={gold ? '#f5c542' : '#000'} emissiveIntensity={st === 8 ? 0.7 : gold ? 0.35 : 0} metalness={gold ? 0.6 : 0} roughness={gold ? 0.3 : 0.9} /></mesh>
          {st >= 4 && <mesh position={[0.35 * s, -0.15 * s, 0.1]}><icosahedronGeometry args={[0.38 * s, 1]} /><meshStandardMaterial color={crownCol} flatShading /></mesh>}
          {st >= 4 && <mesh position={[-0.33 * s, -0.1 * s, -0.1]}><icosahedronGeometry args={[0.4 * s, 1]} /><meshStandardMaterial color={crownCol} flatShading /></mesh>}
          {st >= 5 && season !== 'winter' && Array.from({ length: 7 }).map((_, i) => (
            <mesh key={i} position={[Math.cos(i * 0.9) * 0.55 * s, Math.sin(i * 1.7) * 0.35 * s, Math.sin(i * 0.9) * 0.55 * s]}>
              <sphereGeometry args={[0.06 * s, 6, 6]} /><meshStandardMaterial color={st >= 6 ? '#e63946' : '#ff9ec7'} />
            </mesh>
          ))}
        </group>
        {st === 8 && <pointLight position={[0, s * 1.4, 0]} intensity={6} distance={4} color="#ffe08a" />}
      </>}
    </group>
  )
}

function Birds({ n }: { n: number }) {
  const g = useRef<Group>(null)
  useFrame(({ clock }) => {
    g.current?.children.forEach((b, i) => {
      const t = clock.elapsedTime * (0.25 + i * 0.03) + i
      b.position.set(Math.cos(t) * (8 + i), 6 + Math.sin(t * 2) * 0.6 + i * 0.2, Math.sin(t) * (8 + i))
      b.rotation.y = -t
      b.children.forEach((w, k) => (w.rotation.z = Math.sin(clock.elapsedTime * 10 + i) * 0.6 * (k ? -1 : 1)))
    })
  })
  return <group ref={g}>{Array.from({ length: n }).map((_, i) => (
    <group key={i}><mesh position={[0.15, 0, 0]}><boxGeometry args={[0.3, 0.02, 0.1]} /><meshStandardMaterial color="#1e293b" /></mesh>
      <mesh position={[-0.15, 0, 0]}><boxGeometry args={[0.3, 0.02, 0.1]} /><meshStandardMaterial color="#1e293b" /></mesh></group>
  ))}</group>
}

export default function Forest() {
  const { lowPower, profile } = useApp()
  const [trees] = useLoad(() => rpc<ForestTree[]>('forest'), [])
  const [season, setSeason] = useState<Season>(() => (['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'] as Season[])[new Date().getMonth()])
  const [night, setNight] = useState(() => { const h = new Date().getHours(); return h < 7 || h >= 19 })
  const [cls, setCls] = useState('')
  const [pick, setPick] = useState<ForestTree | null>(null)
  const classes = useMemo(() => [...new Map((trees ?? []).filter((t) => t.class_id).map((t) => [t.class_id!, { id: t.class_id!, name: t.class, grade: t.grade ?? 0 }])).values()].sort((a, b) => a.grade - b.grade || a.name.localeCompare(b.name)), [trees])
  const visible = (trees ?? []).filter((t) => !cls || t.class_id === cls)
  const mine = trees?.find((t) => t.is_me)

  // Сыныптар — тоғайлар, мектеп орманы — барлық тоғайдың шеңбері
  const positions = useMemo(() => {
    const out = new Map<string, [number, number, number]>()
    const groups: { id: string }[] = cls ? [{ id: cls }] : [...classes, ...(visible.some((t) => !t.class_id) ? [{ id: '' }] : [])]
    const R = cls ? 0 : Math.max(6, groups.length * 1.6)
    groups.forEach((g, gi) => {
      const ang = (gi / groups.length) * Math.PI * 2
      const cx = Math.cos(ang) * R, cz = Math.sin(ang) * R
      visible.filter((t) => (t.class_id ?? '') === (g.id ?? '') || cls).forEach((t, i) => {
        const a = i * 2.4, r = Math.sqrt(i) * 1.15
        out.set(t.id, [cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r])
      })
    })
    return out
  }, [visible, classes, cls])

  return (
    <div>
      <PageHeader emoji="🌳" title="Білім орманы" subtitle="Әр оқушының өз ағашы бар. Кітап оқу расталған сайын (тест немесе кітапханашы растауы) ағаш өседі. Сыныптар бірігіп мектептің орманын құрайды." >
        <select className="input !w-auto" value={cls} onChange={(e) => setCls(e.target.value)}><option value="">🏫 Мектеп орманы</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name} сыныбы</option>)}</select>
        <select className="input !w-auto" value={season} onChange={(e) => setSeason(e.target.value as Season)}><option value="spring">🌷 Көктем</option><option value="summer">☀️ Жаз</option><option value="autumn">🍂 Күз</option><option value="winter">❄️ Қыс</option></select>
        <button className="btn-ghost" onClick={() => setNight(!night)}>{night ? '🌙 Түн' : '🌞 Күн'}</button>
      </PageHeader>
      {mine && (
        <div className="card mb-4 flex flex-wrap items-center gap-4">
          <div className="text-4xl">🌱</div>
          <div className="flex-1 min-w-[200px]"><div className="font-bold">Сенің ағашың: {treeStage(mine.books).name} · {mine.books} кітап</div>
            {treeStage(mine.books).next && <><Progress value={(mine.books / treeStage(mine.books).next!.min) * 100} className="mt-2" /><div className="text-xs text-slate-500 mt-1">Келесі кезең «{treeStage(mine.books).next!.name}» — {treeStage(mine.books).next!.min - mine.books} кітап қалды</div></>}
          </div>
        </div>
      )}
      <div className="h-[68vh] rounded-3xl overflow-hidden relative">
        <Canvas camera={{ position: [0, 6, 11], fov: 50 }} dpr={lowPower ? 1 : [1, 1.5]} shadows={false}>
          {night ? <><color attach="background" args={['#050f26']} /><Stars radius={60} depth={30} count={lowPower ? 800 : 2500} factor={3} fade /></> : <Sky sunPosition={[10, 12, 5]} turbidity={4} />}
          <ambientLight intensity={night ? 0.25 : 0.7} />
          <directionalLight position={[8, 12, 6]} intensity={night ? 0.25 : 1.2} color={night ? '#9db4ff' : '#fff6e0'} />
          {night && <pointLight position={[0, 8, 0]} intensity={20} color="#9db4ff" />}
          <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[60, 64]} /><meshStandardMaterial color={GROUND[season]} /></mesh>
          {visible.map((t) => <Tree key={t.id} t={t} season={season} pos={positions.get(t.id) ?? [0, 0, 0]} onPick={() => setPick(t)} />)}
          {!lowPower && !night && <Birds n={6} />}
          <OrbitControls maxPolarAngle={Math.PI / 2.1} minDistance={3} maxDistance={60} />
        </Canvas>
        {!visible.length && <div className="absolute inset-0 grid place-items-center text-white/90 font-semibold text-center p-6 bg-navy-950/30">Орман әлі бос. Оқушылар тіркеліп, кітап оқыған сайын ағаштар пайда болады 🌱</div>}
        <div className="absolute bottom-3 left-3 text-xs text-white bg-navy-950/50 rounded-xl px-3 py-1.5">Айналдыру, масштабтау · ағашты басып, жетістіктерін көр{profile?.role === 'student' ? ' · жасыл шеңбер — сенің ағашың' : ''}</div>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2 mt-4 text-center text-xs">
        {TREE_STAGES.map((s, i) => <div key={s.name} className="card !p-2"><div className="text-xl">{['🟫', '🌰', '🌱', '🌿', '🌳', '🌸', '🍎', '🌟', '👑'][i]}</div><b>{s.min}</b> кітап<div className="text-slate-500">{s.name}</div></div>)}
      </div>
      <Modal open={!!pick} onClose={() => setPick(null)} title={pick ? `${pick.name}${pick.class ? ' · ' + pick.class : ''}` : ''}>
        {pick && <div className="space-y-3">
          <div className="text-lg font-bold">{treeStage(pick.books).name}</div>
          <div>Расталған оқылған кітаптар: <b>{pick.books}</b></div>
          <div className="font-semibold">Жетістіктері:</div>
          {pick.awards.length ? <div className="flex flex-wrap gap-2">{pick.awards.map((a) => <span key={a.title} className="chip !text-sm">{a.icon} {a.title}</span>)}</div> : <div className="text-slate-500 text-sm">Әзірге марапат жоқ.</div>}
          <p className="text-xs text-slate-500">Ата-ана келісімі болмаса, оқушының аты көрсетілмейді — тек оқырман нөмірі.</p>
        </div>}
      </Modal>
    </div>
  )
}
