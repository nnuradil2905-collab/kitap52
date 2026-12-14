import { motion } from 'framer-motion'
import { useMemo } from 'react'
import { useApp } from '../lib/store'

const ITEMS = ['А', 'Ә', 'Б', 'Ғ', 'Қ', 'Ң', 'Ө', 'Ұ', 'Ү', 'І', 'Һ', '🪐', '🌳', '✨', '📖', '🌙', '⭐', '🦉', '🔭', '🧪', '🌍', '🍃']

/** Басты беттегі үлкен анимациялық ашық кітап: ішінен әріптер, ғаламшарлар, ағаштар, жарық бөлшектері көтеріледі */
export default function HeroBook() {
  const { lowPower } = useApp()
  const parts = useMemo(() => Array.from({ length: lowPower ? 10 : 28 }, (_, i) => ({
    i, item: ITEMS[i % ITEMS.length], x: (Math.random() - 0.5) * 340, delay: Math.random() * 6, dur: 5 + Math.random() * 5,
    size: 14 + Math.random() * 22, rot: (Math.random() - 0.5) * 90,
  })), [lowPower])
  const sparks = useMemo(() => Array.from({ length: lowPower ? 6 : 24 }, (_, i) => ({ i, x: (Math.random() - 0.5) * 300, delay: Math.random() * 4, dur: 3 + Math.random() * 3 })), [lowPower])

  return (
    <div className="relative h-[340px] sm:h-[420px] w-full max-w-[560px] mx-auto select-none" aria-hidden>
      {/* жарық шоғы */}
      <div className="absolute left-1/2 bottom-24 -translate-x-1/2 w-[420px] h-[320px] rounded-full bg-[radial-gradient(closest-side,rgba(255,224,138,.65),rgba(76,201,240,.25),transparent)] blur-2xl" />
      {/* көтерілетін бөлшектер */}
      {parts.map((p) => (
        <motion.span key={p.i} className="absolute left-1/2 bottom-28 font-display font-extrabold text-gold-300 drop-shadow-[0_0_10px_rgba(255,224,138,.9)]"
          style={{ fontSize: p.size }}
          initial={{ x: p.x * 0.2, y: 0, opacity: 0, rotate: 0, scale: 0.4 }}
          animate={{ x: p.x, y: -300, opacity: [0, 1, 1, 0], rotate: p.rot, scale: 1 }}
          transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: 'easeOut' }}>{p.item}</motion.span>
      ))}
      {sparks.map((s) => (
        <motion.span key={'s' + s.i} className="absolute left-1/2 bottom-28 w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_12px_4px_rgba(255,255,255,.8)]"
          initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: s.x, y: -260, opacity: [0, 1, 0] }} transition={{ duration: s.dur, delay: s.delay, repeat: Infinity }} />
      ))}
      {/* ашық кітап */}
      <div className="absolute left-1/2 bottom-6 -translate-x-1/2 [perspective:1200px]">
        <motion.div className="relative w-[320px] sm:w-[440px] h-[150px] sm:h-[190px]" style={{ transformStyle: 'preserve-3d', rotateX: 52 }}
          animate={lowPower ? {} : { rotateZ: [-1.5, 1.5, -1.5] }} transition={{ duration: 8, repeat: Infinity }}>
          {/* мұқаба */}
          <div className="absolute -inset-3 rounded-2xl bg-gradient-to-br from-navy-700 to-navy-950 shadow-[0_30px_60px_rgba(5,15,38,.6)] border-2 border-gold-500/60" />
          {/* сол бет */}
          <div className="absolute left-0 top-0 w-1/2 h-full rounded-l-xl bg-gradient-to-r from-amber-50 to-white origin-right ornament-bg overflow-hidden" style={{ transform: 'rotateY(12deg)' }}>
            {Array.from({ length: 7 }).map((_, i) => <div key={i} className="h-1.5 bg-slate-300/70 rounded mx-5 mt-4" style={{ width: `${60 + ((i * 17) % 30)}%` }} />)}
          </div>
          {/* оң бет */}
          <div className="absolute right-0 top-0 w-1/2 h-full rounded-r-xl bg-gradient-to-l from-amber-50 to-white origin-left ornament-bg overflow-hidden" style={{ transform: 'rotateY(-12deg)' }}>
            {Array.from({ length: 7 }).map((_, i) => <div key={i} className="h-1.5 bg-slate-300/70 rounded mx-5 mt-4" style={{ width: `${55 + ((i * 23) % 35)}%` }} />)}
          </div>
          {/* парақталатын бет */}
          {!lowPower && (
            <motion.div className="absolute right-0 top-0 w-1/2 h-full rounded-r-xl bg-gradient-to-l from-white to-amber-100 origin-left shadow-md"
              style={{ transformStyle: 'preserve-3d' }}
              animate={{ rotateY: [-12, -168, -168, -12] }} transition={{ duration: 6, repeat: Infinity, times: [0, 0.4, 0.6, 1], ease: 'easeInOut' }} />
          )}
          <div className="absolute left-1/2 top-0 bottom-0 w-1 -translate-x-1/2 bg-gradient-to-b from-gold-400 to-gold-500 shadow-gold" />
        </motion.div>
      </div>
    </div>
  )
}
