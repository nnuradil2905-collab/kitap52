import { motion } from 'framer-motion'
import { useState } from 'react'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PageHeader, Tabs } from '../components/ui'
import { LEVELS, XP_RULES } from '../data/seed'
import { rpc } from '../lib/api'
import { useLoad } from '../lib/store'
import { levelOf } from '../lib/util'

type L = { name: string; class: string; xp: number; books: number; avatar: string }
export default function Rating() {
  const [tab, setTab] = useState<'students' | 'classes' | 'rules'>('students')
  const [lb] = useLoad(() => rpc<L[]>('leaderboard', { lim: 50 }), [])
  const [cl] = useLoad(() => rpc<{ class: string; xp: number; books: number; students: number }[]>('class_leaderboard'), [])
  const top3 = (lb ?? []).slice(0, 3)
  return (
    <div>
      <PageHeader emoji="🏆" title="Рейтинг" subtitle="Үздік оқырмандар мен сыныптар. Аты тек ата-ана келісімі болса көрсетіледі." />
      <Tabs value={tab} onChange={setTab} items={[{ id: 'students', label: '👩‍🎓 Оқырмандар' }, { id: 'classes', label: '🏫 Сыныптар' }, { id: 'rules', label: '⭐ Ұпай ережесі' }]} />
      {tab === 'students' && <>
        <div className="grid grid-cols-3 gap-3 items-end max-w-2xl mx-auto mb-6">
          {[1, 0, 2].map((k) => top3[k] && (
            <motion.div key={k} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: k * 0.15 }} className="text-center">
              <div className="text-4xl">{top3[k].avatar}</div><div className="font-bold text-sm truncate">{top3[k].name}</div><div className="text-xs text-slate-500">{top3[k].class}</div>
              <div className={`mt-2 rounded-t-2xl font-display font-extrabold text-2xl grid place-items-center ${['h-32 bg-gradient-to-t from-gold-500 to-gold-300 text-navy-900', 'h-24 bg-gradient-to-t from-slate-400 to-slate-200 text-navy-900', 'h-16 bg-gradient-to-t from-amber-700 to-amber-500 text-white'][k]}`}>{k + 1}<span className="text-xs font-semibold">{top3[k].xp} XP</span></div>
            </motion.div>
          ))}
        </div>
        <div className="card overflow-x-auto"><table className="table"><thead><tr><th>#</th><th>Оқырман</th><th>Сынып</th><th>Деңгей</th><th>Кітап</th><th>XP</th></tr></thead>
          <tbody>{(lb ?? []).map((r, i) => <tr key={i}><td className="font-bold">{i + 1}</td><td>{r.avatar} {r.name}</td><td>{r.class}</td><td>{levelOf(r.xp).name}</td><td>{r.books}</td><td className="font-bold">{r.xp}</td></tr>)}</tbody></table>
          {!lb?.length && <p className="text-slate-500 text-center py-6">Әзірге дерек жоқ.</p>}</div>
      </>}
      {tab === 'classes' && <div className="space-y-4">
        <div className="card h-80"><ResponsiveContainer><BarChart data={(cl ?? []).slice(0, 15)}><XAxis dataKey="class" fontSize={12} /><YAxis fontSize={12} /><Tooltip /><Bar dataKey="xp" name="XP" fill="#22b4e6" radius={[8, 8, 0, 0]} /><Bar dataKey="books" name="Кітап" fill="#f5c542" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div>
        <div className="card overflow-x-auto"><table className="table"><thead><tr><th>#</th><th>Сынып</th><th>Оқушы</th><th>Оқылған кітап</th><th>Жалпы XP</th></tr></thead>
          <tbody>{(cl ?? []).map((r, i) => <tr key={r.class}><td>{i + 1}</td><td className="font-bold">{r.class}</td><td>{r.students}</td><td>{r.books}</td><td>{r.xp}</td></tr>)}</tbody></table></div>
      </div>}
      {tab === 'rules' && <div className="grid md:grid-cols-2 gap-4">
        <div className="card"><h3 className="font-bold mb-3">Ұпай жинау</h3>{Object.values(XP_RULES).map((r) => <div key={r.label} className="flex justify-between py-1.5 border-b border-slate-200/50 dark:border-white/10"><span>{r.label}</span><b className="text-gold-500">{r.points} XP</b></div>)}
          <p className="text-xs text-slate-500 mt-3">Бір тапсырмаға ұпай тек бір рет беріледі (серверде тексеріледі). Күнделік үшін — күніне бір рет.</p></div>
        <div className="card"><h3 className="font-bold mb-3">Деңгейлер</h3>{LEVELS.map((l, i) => <div key={l.name} className="flex justify-between py-1.5 border-b border-slate-200/50 dark:border-white/10"><span>{['🌱', '🔎', '📖', '🧠', '🎓', '🖋️', '🌍', '🦉', '👑'][i]} {l.name}</span><b>{l.min}+ XP</b></div>)}</div>
      </div>}
    </div>
  )
}
