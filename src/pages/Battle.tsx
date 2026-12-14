import { AnimatePresence, motion } from 'framer-motion'
import { Crown, Play, Eye, SkipForward, Flag, Users } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Celebrate from '../components/Celebrate'
import { Empty, Field, PageHeader, Qr } from '../components/ui'
import { db, rpc, subscribeBattle } from '../lib/api'
import { useAction, useApp, useLoad } from '../lib/store'
import type { BattleState, GameTask, Quiz } from '../lib/types'
import { appUrl } from '../lib/util'

const COLORS = ['bg-rose-500', 'bg-sky-500', 'bg-amber-500', 'bg-emerald-500']
const SHAPES = ['▲', '◆', '●', '■']
const KINDS: Record<string, string> = { character: 'Кейіпкерді тап', author: 'Авторды тап', work: 'Шығарманы анықта', crossword: 'Әдеби сөзжұмбақ', quest: 'Интерактивті квест', fast: 'Жылдам сұрақтар' }

function useBattle(pin?: string) {
  const [st, setSt] = useState<BattleState | null>(null)
  const load = useCallback(async () => { if (pin) setSt(await rpc<BattleState>('battle_state', { p: pin }).catch(() => null)) }, [pin])
  useEffect(() => { load() }, [load])
  useEffect(() => { if (st?.id) return subscribeBattle(st.id, load) }, [st?.id, load])
  return { st, load }
}
function useTimer(st: BattleState | null) {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (st?.status !== 'question' || !st.started_at) return setLeft(0)
    const f = () => setLeft(Math.max(0, Math.ceil(st.seconds - (Date.now() - new Date(st.started_at!).getTime()) / 1000)))
    f(); const t = setInterval(f, 250); return () => clearInterval(t)
  }, [st?.status, st?.started_at, st?.seconds, st?.index])
  return left
}

function Leaderboard({ st, big }: { st: BattleState; big?: boolean }) {
  const teams = useMemo(() => {
    if (st.mode === 'solo') return null
    const m = new Map<string, number>(); st.players.forEach((p) => m.set(p.team ?? '—', (m.get(p.team ?? '—') ?? 0) + p.score))
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [st])
  return (
    <div className="space-y-2">
      {teams && teams.map(([t, s], i) => <div key={t} className={`flex justify-between rounded-2xl px-4 py-2 font-bold ${i === 0 ? 'bg-gold-400 text-navy-900' : 'bg-white/10'}`}><span>{i + 1}. {t}</span><span>{s}</span></div>)}
      <AnimatePresence>
        {st.players.slice(0, big ? 10 : 20).map((p, i) => (
          <motion.div layout key={p.id} className={`flex justify-between rounded-2xl px-4 ${big ? 'py-3 text-xl' : 'py-2'} ${i === 0 ? 'bg-gradient-to-r from-gold-400 to-gold-300 text-navy-900' : 'bg-white/70 dark:bg-white/10'}`}>
            <span className="font-semibold">{i === 0 && <Crown size={16} className="inline mr-1" />}{i + 1}. {p.nickname}{p.team && st.mode !== 'solo' ? <span className="opacity-60 text-sm"> · {p.team}</span> : null}</span><span className="font-extrabold">{p.score}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

function Host({ pin }: { pin: string }) {
  const { st } = useBattle(pin)
  const left = useTimer(st)
  const { run } = useAction()
  const [answered, setAnswered] = useState(0)
  useEffect(() => { if (st?.status === 'question') rpc<number>('battle_answers_count', { rid: st.id, idx: st.index }).then(setAnswered).catch(() => {}) }, [st])
  useEffect(() => { if (st?.status === 'question' && left === 0 && st.started_at) run(() => rpc('battle_control', { rid: st.id, action: 'reveal' })) }, [left]) // eslint-disable-line
  if (!st) return <Empty text="Бөлме табылмады." />
  const act = (action: string) => run(() => rpc('battle_control', { rid: st.id, action }))
  return (
    <div className="rounded-[2rem] bg-gradient-to-br from-navy-950 via-indigo-950 to-navy-800 text-white p-5 sm:p-8 min-h-[80vh]">
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div><div className="text-sm opacity-70">{st.title} · {st.mode === 'solo' ? 'Оқушы мен оқушы' : st.mode === 'class' ? 'Сынып пен сынып' : 'Командалық'}</div>
          <div className="font-display text-5xl sm:text-7xl font-extrabold tracking-widest text-gold-300">PIN {pin}</div>
          <div className="text-sm opacity-80">Телефоннан: {appUrl('/battle')} → PIN енгіз</div></div>
        <Qr text={appUrl(`/battle/${pin}`)} size={150} />
      </div>
      {st.status === 'lobby' && (
        <div className="text-center">
          <div className="text-2xl mb-4"><Users className="inline" /> Қатысушылар: <b>{st.players.length}</b></div>
          <div className="flex flex-wrap gap-2 justify-center mb-8">{st.players.map((p) => <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} key={p.id} className="px-4 py-2 rounded-full bg-white/15 font-semibold">{p.nickname}</motion.span>)}</div>
          <button className="btn-gold text-xl !px-8 !py-4" disabled={!st.players.length} onClick={() => act('next')}><Play />Ойынды бастау</button>
        </div>
      )}
      {(st.status === 'question' || st.status === 'reveal') && st.question && (
        <div className="grid lg:grid-cols-[1fr_320px] gap-6">
          <div>
            <div className="flex justify-between items-center mb-4">
              <span className="chip !bg-white/15 !text-white !text-base">Сұрақ {st.index + 1} / {st.total}</span>
              <span className={`w-20 h-20 rounded-full grid place-items-center text-4xl font-extrabold ${left <= 5 ? 'bg-rose-500' : 'bg-white/15'}`}>{st.status === 'question' ? left : '✓'}</span>
              <span className="chip !bg-white/15 !text-white !text-base">Жауап берді: {answered}/{st.players.length}</span>
            </div>
            <motion.h2 key={st.index} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-display text-3xl sm:text-5xl font-bold text-center my-8 leading-tight">{st.question.q}</motion.h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {st.question.options.map((o, k) => (
                <div key={k} className={`${COLORS[k]} rounded-3xl p-5 text-2xl font-bold flex items-center gap-3 transition ${st.status === 'reveal' && st.question!.answer !== k ? 'opacity-30' : ''} ${st.status === 'reveal' && st.question!.answer === k ? 'ring-8 ring-white scale-[1.03]' : ''}`}>
                  <span className="text-3xl">{SHAPES[k]}</span>{o}
                </div>
              ))}
            </div>
            <div className="flex justify-center gap-3 mt-8">
              {st.status === 'question' && <button className="btn-ghost !text-white" onClick={() => act('reveal')}><Eye />Жауапты көрсету</button>}
              {st.status === 'reveal' && <button className="btn-gold text-lg" onClick={() => act('next')}><SkipForward />{st.index + 1 >= st.total ? 'Қорытынды' : 'Келесі сұрақ'}</button>}
              <button className="btn-ghost !text-white" onClick={() => act('finish')}><Flag />Аяқтау</button>
            </div>
          </div>
          <div><h3 className="font-bold text-xl mb-3">🔴 Тікелей рейтинг</h3><Leaderboard st={st} /></div>
        </div>
      )}
      {st.status === 'finished' && (
        <div className="max-w-2xl mx-auto text-center">
          <div className="text-7xl">🏆</div><h2 className="font-display text-4xl font-extrabold my-4">Жеңімпаздар!</h2>
          <Leaderboard st={st} big />
          <p className="mt-4 opacity-70 text-sm">Жеңімпазға +300 XP, тіркелген қатысушыларға +50 XP автоматты түрде берілді.</p>
        </div>
      )}
    </div>
  )
}

function Player({ pin }: { pin: string }) {
  const { profile } = useApp()
  const { st } = useBattle(pin)
  const left = useTimer(st)
  const key = 'k52-battle-' + pin
  const [me, setMe] = useState<{ player_id: string; token: string } | null>(() => JSON.parse(sessionStorage.getItem(key) ?? 'null'))
  const [nick, setNick] = useState(profile ? profile.full_name.split(' ')[1] ?? profile.full_name : '')
  const [team, setTeam] = useState('')
  const [picked, setPicked] = useState<Record<number, number>>({})
  const [party, setParty] = useState(false)
  const { busy, run } = useAction()
  const { classes } = useApp()
  useEffect(() => { if (st?.status === 'finished' && me && st.players[0]?.id === me.player_id) setParty(true) }, [st?.status]) // eslint-disable-line
  if (!st) return <Empty text="Мұндай PIN-кодты бөлме табылмады." emoji="🔎" />
  const myP = st.players.find((p) => p.id === me?.player_id)
  const rank = myP ? st.players.findIndex((p) => p.id === myP.id) + 1 : 0

  if (!me) return (
    <div className="max-w-md mx-auto card">
      <h2 className="h2 mb-4">⚔️ {st.title}</h2>
      <form onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await rpc('battle_join', { p: pin, nick, team: team || null }); sessionStorage.setItem(key, JSON.stringify(r)); setMe(r) }) }}>
        <Field label="Атың (ойындағы есім)"><input className="input" value={nick} onChange={(e) => setNick(e.target.value)} required minLength={2} maxLength={24} /></Field>
        {st.mode === 'team' && <Field label="Команда"><select className="input" value={team} onChange={(e) => setTeam(e.target.value)} required><option value="">Таңда…</option>{['Қыран', 'Сұңқар', 'Тұлпар', 'Барыс'].map((t) => <option key={t}>{t}</option>)}</select></Field>}
        {st.mode === 'class' && <Field label="Сыныбың"><select className="input" value={team} onChange={(e) => setTeam(e.target.value)} required><option value="">Таңда…</option>{(classes.length ? classes.map((c) => `${c.grade}${c.letter}`) : Array.from({ length: 11 }, (_, i) => `${i + 1}-сынып`)).map((c) => <option key={c}>{c}</option>)}</select></Field>}
        <button className="btn-primary w-full" disabled={busy}>Қосылу</button>
        {!profile && <p className="text-xs text-slate-500 mt-2">Жүйеге кірмесең де ойнай аласың, бірақ XP тек тіркелген оқушыға беріледі.</p>}
      </form>
    </div>
  )
  return (
    <div className="max-w-md mx-auto">
      <Celebrate open={party} onClose={() => setParty(false)} title="Сен жеңдің!" subtitle="Book Battle чемпионы" xp={profile ? 300 : undefined} icon="⚔️" />
      <div className="card text-center mb-3"><div className="text-sm text-slate-500">{myP?.nickname}{myP?.team ? ` · ${myP.team}` : ''}</div><div className="font-display text-3xl font-extrabold">{myP?.score ?? 0} ұпай</div>{rank > 0 && <div className="text-sm">{rank}-орын / {st.players.length}</div>}</div>
      {st.status === 'lobby' && <div className="card text-center py-12"><div className="text-5xl animate-float">⏳</div><p className="mt-3 font-semibold">Ойын басталуын күтіңіз…</p><p className="text-sm text-slate-500">Сұрақтар тақтада көрсетіледі</p></div>}
      {st.status === 'question' && st.question && (
        picked[st.index] !== undefined ? <div className="card text-center py-12"><div className="text-5xl">📨</div><p className="mt-3 font-semibold">Жауабың қабылданды!</p><p className="text-sm text-slate-500">Қалған уақыт: {left} с</p></div> : (
          <div>
            <div className="text-center mb-3 font-bold">Сұрақ {st.index + 1} · <span className={left <= 5 ? 'text-rose-500' : ''}>{left} с</span></div>
            <div className="text-center text-sm mb-3 px-2">{st.question.q}</div>
            <div className="grid grid-cols-2 gap-3">
              {st.question.options.map((o, k) => (
                <button key={k} disabled={busy || left === 0} className={`${COLORS[k]} text-white rounded-3xl p-4 min-h-[110px] font-bold flex flex-col items-center justify-center gap-1 active:scale-95`}
                  onClick={() => run(async () => { await rpc('battle_answer', { pid: me.player_id, tok: me.token, ans: k }); setPicked((p) => ({ ...p, [st.index]: k })) })}>
                  <span className="text-3xl">{SHAPES[k]}</span><span className="text-sm leading-tight">{o}</span>
                </button>
              ))}
            </div>
          </div>
        )
      )}
      {st.status === 'reveal' && st.question && (
        <div className={`card text-center py-10 ${picked[st.index] === st.question.answer ? 'bg-emerald2-400/25' : 'bg-rose-400/20'}`}>
          <div className="text-6xl">{picked[st.index] === st.question.answer ? '🎯' : picked[st.index] === undefined ? '⌛' : '❌'}</div>
          <p className="mt-2 font-bold text-xl">{picked[st.index] === st.question.answer ? 'Дұрыс!' : picked[st.index] === undefined ? 'Үлгермедің' : 'Қате'}</p>
          <p className="text-sm">Дұрыс жауап: {st.question.options[st.question.answer!]}</p>
        </div>
      )}
      {st.status === 'finished' && <div className="card"><h3 className="font-bold text-center mb-3">🏁 Ойын аяқталды</h3><Leaderboard st={st} /></div>}
    </div>
  )
}

function Lobby() {
  const { profile } = useApp()
  const nav = useNavigate()
  const [pin, setPin] = useState('')
  const staff = profile && ['admin', 'librarian', 'teacher'].includes(profile.role)
  const [tasks] = useLoad(async () => staff ? db.list<GameTask>('game_tasks') : [], [staff])
  const [quizzes] = useLoad(async () => staff ? db.list<Quiz>('quizzes') : [], [staff])
  const [title, setTitle] = useState('Book Battle')
  const [mode, setMode] = useState('solo')
  const [secs, setSecs] = useState(20)
  const [kinds, setKinds] = useState<string[]>(Object.keys(KINDS))
  const [quizIds, setQuizIds] = useState<string[]>([])
  const [count, setCount] = useState(10)
  const { busy, run } = useAction()

  async function create() {
    const pool = [
      ...(tasks ?? []).filter((t) => kinds.includes(t.kind)).map((t) => ({ q: t.prompt, options: t.options, answer: t.answer })),
      ...(quizzes ?? []).filter((q) => quizIds.includes(q.id)).flatMap((q) => q.questions.map((x) => ({ q: x.q, options: x.options, answer: x.answer! }))),
    ].sort(() => Math.random() - 0.5).slice(0, count)
    if (!pool.length) throw new Error('Сұрақ түрін немесе тестті таңдаңыз')
    const r = await rpc('battle_create', { t: title, m: mode, secs, qs: pool.map((q) => ({ ...q, options: q.options.slice(0, 4) })) })
    nav(`/battle/${r.pin}?host=1`)
  }

  return (
    <div>
      <PageHeader emoji="⚔️" title="Book Battle" subtitle="Интеллектуалды сайыс: сұрақтар интерактивті тақтада, жауап — телефоннан. Нәтиже нақты уақытта жаңарады." />
      <div className="grid lg:grid-cols-2 gap-5">
        <form className="card bg-gradient-to-br from-rose-400/15 to-amber-300/10" onSubmit={(e) => { e.preventDefault(); if (pin.length === 6) nav(`/battle/${pin}`) }}>
          <h2 className="h2 mb-4">📱 Ойынға қосылу</h2>
          <input className="input text-center text-4xl font-extrabold tracking-[.4em] !py-5" inputMode="numeric" maxLength={6} placeholder="000000" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
          <button className="btn-primary w-full mt-4 text-lg" disabled={pin.length !== 6}>Кіру</button>
        </form>
        {staff ? (
          <div className="card">
            <h2 className="h2 mb-4">🖥️ Ойын бөлмесін ашу</h2>
            <Field label="Атауы"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Жарыс түрі"><select className="input" value={mode} onChange={(e) => setMode(e.target.value)}><option value="solo">Оқушы мен оқушы</option><option value="class">Сынып пен сынып</option><option value="team">Командалық</option></select></Field>
              <Field label="Уақыт (сек)"><select className="input" value={secs} onChange={(e) => setSecs(+e.target.value)}>{[10, 15, 20, 30, 45, 60].map((s) => <option key={s} value={s}>{s}{s === 10 ? ' (жылдам)' : ''}</option>)}</select></Field>
              <Field label="Сұрақ саны"><input type="number" className="input" min={3} max={50} value={count} onChange={(e) => setCount(+e.target.value)} /></Field>
            </div>
            <div className="label">Әдеби ойын түрлері</div>
            <div className="flex flex-wrap gap-2 mb-3">{Object.entries(KINDS).map(([k, l]) => <label key={k} className={`chip cursor-pointer !text-sm ${kinds.includes(k) ? '!bg-navy-800 !text-white' : ''}`}><input type="checkbox" className="hidden" checked={kinds.includes(k)} onChange={() => setKinds(kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k])} />{l}</label>)}</div>
            <div className="label">Кітап викториналарын қосу</div>
            <div className="max-h-40 overflow-auto rounded-2xl border border-slate-200 dark:border-white/10 p-2 mb-4">{(quizzes ?? []).map((q) => <label key={q.id} className="flex gap-2 text-sm py-0.5"><input type="checkbox" checked={quizIds.includes(q.id)} onChange={() => setQuizIds(quizIds.includes(q.id) ? quizIds.filter((x) => x !== q.id) : [...quizIds, q.id])} />{q.title}</label>)}</div>
            <button className="btn-gold w-full text-lg" disabled={busy} onClick={() => run(create)}>Бөлме ашу және PIN алу</button>
          </div>
        ) : (
          <div className="card"><h2 className="h2 mb-2">🖥️ Бөлме ашу</h2><p className="text-slate-500">Ойын бөлмесін мұғалім немесе кітапханашы ашады. PIN-кодты тақтадан көріп, сол жақтағы өріске енгізіңіз.</p></div>
        )}
      </div>
    </div>
  )
}

export default function Battle() {
  const { pin } = useParams()
  const [sp] = useSearchParams()
  if (!pin) return <Lobby />
  return sp.get('host') ? <Host pin={pin} /> : <Player pin={pin} />
}
