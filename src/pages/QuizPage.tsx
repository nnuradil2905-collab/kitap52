import { motion } from 'framer-motion'
import { CheckCircle2, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Celebrate from '../components/Celebrate'
import { Empty, Loader, LoginPrompt, Progress } from '../components/ui'
import { rpc } from '../lib/api'
import { useAction, useApp, useLoad } from '../lib/store'
import type { Quiz } from '../lib/types'

export default function QuizPage() {
  const { id } = useParams()
  const { profile, refreshProfile, booksById } = useApp()
  const [quiz, , loading] = useLoad(() => rpc<Quiz>('get_quiz', { qid: id }), [id])
  const [i, setI] = useState(0)
  const [ans, setAns] = useState<number[]>([])
  const [res, setRes] = useState<{ score: number; total: number; passed: boolean; xp: number; correct: number[] } | null>(null)
  const [party, setParty] = useState(false)
  const { busy, run } = useAction()
  if (!profile) return <LoginPrompt text="Тест тапсыру және ұпай жинау үшін жүйеге кіріңіз." />
  if (loading) return <Loader />
  if (!quiz) return <Empty text="Тест табылмады." />
  const q = quiz.questions[i]
  const book = quiz.book_id ? booksById.get(quiz.book_id) : null

  async function finish(final: number[]) {
    const r = await run(() => rpc('submit_quiz', { qid: quiz!.id, answers: final }))
    if (r) { setRes(r); refreshProfile(); if (r.passed) setParty(true) }
  }

  if (res) return (
    <div className="max-w-2xl mx-auto space-y-4">
      <Celebrate open={party} onClose={() => setParty(false)} title="Керемет! Тест сәтті тапсырылды" subtitle={book ? `«${book.title}» оқылды деп расталды — ағашың өсті 🌱` : undefined} xp={res.xp} icon="🏅" />
      <div className="card text-center">
        <div className="text-6xl">{res.passed ? '🎉' : '📖'}</div>
        <div className="h2 mt-2">{res.score} / {res.total}</div>
        <p className="mt-2">{res.passed ? `Жарайсың! +${res.xp} XP` : `Тағы бір рет оқып, қайта тапсырып көр. Қатысқаның үшін +${res.xp} XP (бір рет беріледі).`}</p>
      </div>
      <div className="card space-y-3">
        {quiz.questions.map((qq, k) => (
          <div key={k} className="flex gap-2">
            {ans[k] === res.correct[k] ? <CheckCircle2 className="text-emerald2-500 shrink-0" /> : <XCircle className="text-rose-500 shrink-0" />}
            <div><div className="font-semibold">{qq.q}</div><div className="text-sm text-slate-500">Дұрыс жауап: {qq.options[res.correct[k]]}</div></div>
          </div>
        ))}
      </div>
      <div className="flex gap-2 justify-center">
        <button className="btn-ghost" onClick={() => { setRes(null); setAns([]); setI(0) }}>Қайта тапсыру</button>
        {book && <Link to={`/book/${book.id}`} className="btn-primary">Кітапқа оралу</Link>}
      </div>
    </div>
  )

  return (
    <div className="max-w-2xl mx-auto">
      <div className="card">
        <div className="text-sm text-slate-500">{quiz.title}</div>
        <Progress value={(i / quiz.questions.length) * 100} className="my-3" />
        <div className="text-xs text-slate-500 mb-1">Сұрақ {i + 1} / {quiz.questions.length}</div>
        <motion.h2 key={i} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="font-display text-2xl font-bold mb-5">{q.q}</motion.h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {q.options.map((o, k) => (
            <button key={k} disabled={busy} className={`btn justify-start text-left !py-4 border-2 ${['border-sky2-400/40 hover:bg-sky2-400/15', 'border-emerald2-400/40 hover:bg-emerald2-400/15', 'border-gold-400/50 hover:bg-gold-400/15', 'border-violet-400/40 hover:bg-violet-400/15'][k % 4]}`}
              onClick={() => { const a = [...ans]; a[i] = k; setAns(a); if (i + 1 < quiz.questions.length) setI(i + 1); else finish(a) }}>
              <span className="w-7 h-7 rounded-full bg-white/70 dark:bg-white/10 grid place-items-center text-sm font-bold shrink-0">{'АӘБВГ'[k]}</span>{o}
            </button>
          ))}
        </div>
        {i > 0 && <button className="btn-ghost mt-4" onClick={() => setI(i - 1)}>← Алдыңғы сұрақ</button>}
      </div>
      <p className="text-xs text-slate-500 text-center mt-3">Жауаптар серверде тексеріледі. Бір тесттен ұпай тек бір рет беріледі.</p>
    </div>
  )
}
