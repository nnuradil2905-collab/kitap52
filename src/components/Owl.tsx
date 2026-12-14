import { motion } from 'framer-motion'

/** Зерек — ұлттық нақыштағы үкі (көлемді градиенттер, тақия мен үкі қауырсыны) */
export default function Owl({ size = 160, talking = false, listening = false }: { size?: number; talking?: boolean; listening?: boolean }) {
  return (
    <motion.svg width={size} height={size} viewBox="0 0 200 200" animate={{ y: [0, -6, 0] }} transition={{ duration: 3.5, repeat: Infinity }} role="img" aria-label="Зерек үкі">
      <defs>
        <radialGradient id="ob" cx=".4" cy=".35"><stop offset="0" stopColor="#5b7bd6" /><stop offset=".7" stopColor="#1a4396" /><stop offset="1" stopColor="#0b1f4d" /></radialGradient>
        <radialGradient id="obelly" cx=".5" cy=".3"><stop offset="0" stopColor="#fff7d6" /><stop offset="1" stopColor="#f5c542" /></radialGradient>
        <radialGradient id="oeye" cx=".4" cy=".35"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#dbeafe" /></radialGradient>
        <linearGradient id="ohat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#10b981" /><stop offset="1" stopColor="#047857" /></linearGradient>
        <filter id="osh"><feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#071533" floodOpacity=".35" /></filter>
      </defs>
      <ellipse cx="100" cy="188" rx="48" ry="7" fill="#071533" opacity=".2" />
      <g filter="url(#osh)">
        {/* қанаттар */}
        <motion.path d="M42 110 Q22 140 46 170 Q56 150 58 120 Z" fill="#12306f" animate={talking ? { rotate: [0, -8, 0] } : {}} style={{ originX: '58px', originY: '120px' }} transition={{ duration: 0.6, repeat: Infinity }} />
        <motion.path d="M158 110 Q178 140 154 170 Q144 150 142 120 Z" fill="#12306f" animate={talking ? { rotate: [0, 8, 0] } : {}} style={{ originX: '142px', originY: '120px' }} transition={{ duration: 0.6, repeat: Infinity }} />
        {/* дене */}
        <ellipse cx="100" cy="120" rx="58" ry="64" fill="url(#ob)" />
        <ellipse cx="100" cy="138" rx="36" ry="40" fill="url(#obelly)" />
        {/* ою — кеуде */}
        <g fill="none" stroke="#e0a91b" strokeWidth="2.5" opacity=".9">
          <path d="M100 120 c-8 0 -12 -6 -12 -11 M100 120 c8 0 12 -6 12 -11" />
          <path d="M84 140 q16 10 32 0 M88 154 q12 8 24 0" />
        </g>
        {/* көздер */}
        <circle cx="76" cy="92" r="22" fill="#f5c542" /><circle cx="124" cy="92" r="22" fill="#f5c542" />
        <circle cx="76" cy="92" r="17" fill="url(#oeye)" /><circle cx="124" cy="92" r="17" fill="url(#oeye)" />
        <motion.g animate={{ scaleY: [1, 1, 0.1, 1] }} transition={{ duration: 4, repeat: Infinity, times: [0, 0.92, 0.96, 1] }} style={{ originY: '92px' }}>
          <circle cx="78" cy="93" r="8" fill="#071533" /><circle cx="122" cy="93" r="8" fill="#071533" />
          <circle cx="81" cy="90" r="2.5" fill="#fff" /><circle cx="125" cy="90" r="2.5" fill="#fff" />
        </motion.g>
        {/* тұмсық */}
        <motion.path d="M93 106 L100 118 L107 106 Z" fill="#e0a91b" stroke="#7c4a03" strokeWidth="1.5" animate={talking ? { scaleY: [1, 1.3, 1] } : {}} transition={{ duration: 0.35, repeat: Infinity }} style={{ originY: '106px' }} />
        {/* тақия және үкі қауырсыны */}
        <path d="M62 64 Q100 30 138 64 Q100 56 62 64 Z" fill="url(#ohat)" />
        <path d="M70 62 Q100 50 130 62" stroke="#f5c542" strokeWidth="3" fill="none" />
        <circle cx="100" cy="44" r="4" fill="#f5c542" />
        <path d="M100 42 q4 -22 18 -30 q-6 14 -14 30" fill="#fff" opacity=".95" />
        {/* аяқтар */}
        <path d="M84 182 l-6 6 M84 182 l0 7 M84 182 l6 6 M116 182 l-6 6 M116 182 l0 7 M116 182 l6 6" stroke="#e0a91b" strokeWidth="4" strokeLinecap="round" />
      </g>
      {listening && <motion.circle cx="100" cy="110" r="80" fill="none" stroke="#2ee6a6" strokeWidth="3" initial={{ opacity: 0.8, scale: 0.8 }} animate={{ opacity: 0, scale: 1.2 }} transition={{ duration: 1.2, repeat: Infinity }} />}
    </motion.svg>
  )
}
