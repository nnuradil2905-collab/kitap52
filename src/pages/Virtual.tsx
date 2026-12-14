import { Html, OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookButtons } from '../components/BookActions'
import { BookCover, Modal, PageHeader } from '../components/ui'
import { CATEGORIES } from '../data/seed'
import { useApp } from '../lib/store'
import type { Book } from '../lib/types'
import { coverColors } from '../lib/util'

function Shelf({ x, z, rot, books, title, onPick }: { x: number; z: number; rot: number; books: Book[]; title: string; onPick: (b: Book) => void }) {
  const [hover, setHover] = useState<string | null>(null)
  const rows = 4, perRow = 10
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      {/* корпус */}
      <mesh position={[0, 2, -0.25]}><boxGeometry args={[4.4, 4.2, 0.1]} /><meshStandardMaterial color="#5b3a1e" /></mesh>
      {[-2.2, 2.2].map((sx) => <mesh key={sx} position={[sx, 2, 0]}><boxGeometry args={[0.1, 4.2, 0.6]} /><meshStandardMaterial color="#6d4526" /></mesh>)}
      {Array.from({ length: rows + 1 }).map((_, r) => <mesh key={r} position={[0, r * 1.02 + 0.02, 0]}><boxGeometry args={[4.4, 0.08, 0.6]} /><meshStandardMaterial color="#7a4e2b" /></mesh>)}
      {/* ою-өрнекті маңдайша */}
      <mesh position={[0, 4.25, 0.05]}><boxGeometry args={[4.6, 0.3, 0.65]} /><meshStandardMaterial color="#e0a91b" metalness={0.5} roughness={0.3} /></mesh>
      <Html position={[0, 4.7, 0]} center distanceFactor={9}><div className="whitespace-nowrap px-3 py-1 rounded-full bg-navy-900/80 text-gold-300 text-sm font-bold">{title}</div></Html>
      {books.slice(0, rows * perRow).map((b, i) => {
        const r = Math.floor(i / perRow), k = i % perRow
        const h = 0.72 + ((b.title.length * 7) % 20) / 100
        const [c1] = coverColors(b.title + b.author)
        const hov = hover === b.id
        return (
          <mesh key={b.id} position={[-1.95 + k * 0.42, r * 1.02 + 0.06 + h / 2, hov ? 0.18 : 0]}
            onPointerOver={(e) => { e.stopPropagation(); setHover(b.id); document.body.style.cursor = 'pointer' }}
            onPointerOut={() => { setHover(null); document.body.style.cursor = '' }}
            onClick={(e) => { e.stopPropagation(); onPick(b) }}>
            <boxGeometry args={[0.32, h, 0.48]} />
            <meshStandardMaterial color={c1} emissive={hov ? '#f5c542' : '#000'} emissiveIntensity={hov ? 0.35 : 0} />
            {hov && <Html position={[0, h / 2 + 0.25, 0]} center distanceFactor={7}><div className="whitespace-nowrap px-2 py-1 rounded-lg bg-white text-navy-900 text-xs font-bold shadow">{b.title}</div></Html>}
          </mesh>
        )
      })}
    </group>
  )
}

export default function Virtual() {
  const { books, lowPower } = useApp()
  const [pick, setPick] = useState<Book | null>(null)
  const [mode3d, setMode3d] = useState(!lowPower)
  const groups = useMemo(() => CATEGORIES.map((c) => ({ c, list: books.filter((b) => b.category === c && !b.archived) })).filter((g) => g.list.length), [books])

  return (
    <div>
      <PageHeader emoji="🏛️" title="Виртуалды кітапхана" subtitle="Сөрелер арасында серуенде: тышқанмен немесе саусақпен айналдыр, жақындат, кітапты басып аш.">
        <button className="btn-ghost" onClick={() => setMode3d(!mode3d)}>{mode3d ? '2D сөрелер' : '3D зал'}</button>
      </PageHeader>
      {mode3d ? (
        <div className="h-[70vh] rounded-3xl overflow-hidden bg-gradient-to-b from-navy-900 to-navy-950 relative">
          <Canvas camera={{ position: [0, 4, 13], fov: 55 }} dpr={[1, 1.6]}>
            <color attach="background" args={['#0a1633']} />
            <ambientLight intensity={0.55} />
            <pointLight position={[0, 9, 4]} intensity={60} color="#ffe08a" />
            <directionalLight position={[-6, 8, 6]} intensity={0.8} />
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}><circleGeometry args={[18, 48]} /><meshStandardMaterial color="#173a7a" /></mesh>
            {groups.map((g, i) => {
              const ang = (i / groups.length) * Math.PI * 2
              return <Shelf key={g.c} x={Math.sin(ang) * 9} z={Math.cos(ang) * 9} rot={ang + Math.PI} books={g.list} title={g.c} onPick={setPick} />
            })}
            <OrbitControls target={[0, 2, 0]} maxPolarAngle={Math.PI / 2.05} minDistance={2} maxDistance={16} enablePan={false} />
          </Canvas>
          <div className="absolute bottom-3 left-3 text-xs text-sky-100/80 bg-navy-950/50 rounded-xl px-3 py-1.5">🖱️ Айналдыру · дөңгелек — жақындату · кітапты басу — ашу</div>
        </div>
      ) : (
        <div className="space-y-8">
          {groups.map((g) => (
            <div key={g.c}>
              <h2 className="font-display font-bold text-xl mb-2">{g.c}</h2>
              <div className="relative rounded-2xl p-4 pb-6 bg-gradient-to-b from-amber-900/20 to-amber-900/40 border-b-8 border-amber-800/70 flex gap-3 overflow-x-auto">
                {g.list.map((b) => <button key={b.id} onClick={() => setPick(b)} className="w-20 shrink-0"><BookCover book={b} /></button>)}
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!pick} onClose={() => setPick(null)} title={pick?.title}>
        {pick && <div className="flex gap-4"><BookCover book={pick} className="w-28 shrink-0" />
          <div className="space-y-2"><div className="text-slate-500">{pick.author} · {pick.year ?? '—'}</div><p className="text-sm">{pick.summary}</p>
            <BookButtons book={pick} compact /><Link to={`/book/${pick.id}`} className="text-sky2-500 font-semibold text-sm">Толығырақ →</Link></div></div>}
      </Modal>
    </div>
  )
}
