import { AnimatePresence, motion } from 'framer-motion'
import { useMemo } from 'react'

/** Анимациялық марапаттау рәсімі: конфетти, медаль, ұпай */
export default function Celebrate({ open, onClose, title, subtitle, icon = '🏆', xp }: { open: boolean; onClose: () => void; title: string; subtitle?: string; icon?: string; xp?: number }) {
  const bits = useMemo(() => Array.from({ length: 60 }, (_, i) => ({ i, x: (Math.random() - 0.5) * 900, r: Math.random() * 720, d: 1.6 + Math.random() * 1.6, c: ['#f5c542', '#2ee6a6', '#4cc9f0', '#f472b6', '#a78bfa'][i % 5] })), [open])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[90] grid place-items-center bg-navy-950/70 backdrop-blur-sm overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          {bits.map((b) => (
            <motion.span key={b.i} className="absolute top-1/2 left-1/2 w-2.5 h-4 rounded-sm" style={{ background: b.c }}
              initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }} animate={{ x: b.x, y: [0, -320, 520], rotate: b.r, opacity: [1, 1, 0] }} transition={{ duration: b.d, ease: 'easeOut' }} />
          ))}
          <motion.div className="relative text-center text-white px-6" initial={{ scale: 0.4, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 180, damping: 12 }}>
            <motion.div className="text-[120px] drop-shadow-[0_0_40px_rgba(245,197,66,.8)]" animate={{ rotateY: [0, 360] }} transition={{ duration: 1.6, delay: 0.3 }}>{icon}</motion.div>
            <div className="font-display text-3xl sm:text-4xl font-extrabold">{title}</div>
            {subtitle && <div className="mt-2 text-sky-100">{subtitle}</div>}
            {!!xp && <motion.div className="mt-4 inline-block rounded-full bg-gold-400 text-navy-900 font-extrabold text-2xl px-6 py-2 shadow-gold" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6 }}>+{xp} XP</motion.div>}
            <div className="mt-6 text-sm opacity-70">Жалғастыру үшін басыңыз</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
