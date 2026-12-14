import { Mic, MicOff, Send, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Owl from '../components/Owl'
import { PageHeader, Tabs } from '../components/ui'
import { AI_ENABLED, askZerek, rpc } from '../lib/api'
import { useApp } from '../lib/store'
import type { Book } from '../lib/types'
import { speak } from '../lib/util'

type Msg = { role: 'user' | 'assistant'; content: string; links?: { to: string; label: string }[] }
type Mode = 'chat' | 'quiz' | 'plan' | 'character'

const INTERESTS: [RegExp, string[]][] = [
  [/ертег|сиқыр|ғажайып/i, ['Ертегілер', 'Балалар әдебиеті']], [/ғарыш|жұлдыз|планета|фантаст|робот|болашақ/i, ['Фантастика', 'Ғылым және техника']],
  [/детектив|жұмбақ|құпия|тергеу/i, ['Детектив']], [/тарих|батыр|хан|соғыс/i, ['Тарих', 'Қазақ әдебиеті']], [/өлең|поэзия|жыр/i, ['Поэзия']],
  [/ғылым|физика|химия|табиғат/i, ['Ғылым және техника']], [/компьютер|бағдарлам|ит\b|it|жасанды|ai/i, ['Жасанды интеллект және IT']],
  [/психолог|өзіме сен|мотивац|дос/i, ['Психология']], [/шытырман|саяхат|теңіз|арал/i, ['Әлем әдебиеті']], [/қазақ|абай|әуезов/i, ['Қазақ әдебиеті']],
]

/** ЖИ қосылмаған кезде: кітапхана қорына сүйенген офлайн көмекші (ойдан ештеңе құрастырмайды) */
function offlineAnswer(text: string, books: Book[], age: number, quizzes: { id: string; title: string; book_id: string | null }[], mode: Mode, goal: number): Msg {
  const t = text.toLowerCase()
  const found = books.filter((b) => !b.archived && (t.includes(b.title.toLowerCase()) || b.author.toLowerCase().split(/[ ,]+/).some((w) => w.length > 3 && t.includes(w.toLowerCase()))))
  if (mode === 'character') return { role: 'assistant', content: 'Кейіпкерлермен сұхбат толық ЖИ қызметі қосылғанда ғана жұмыс істейді (әкімші нұсқаулығын қараңыз). Әзірге кітаптың мазмұнын немесе тестін ұсына аламын!' }
  if (mode === 'plan') {
    const b = found[0] ?? books.find((x) => x.age_min <= age && x.age_max >= age)
    if (!b) return { role: 'assistant', content: 'Қай кітапқа жоспар керек? Атауын жаз.' }
    const pages = b.pages ?? 200, days = Math.ceil(pages / goal)
    const lines = Array.from({ length: Math.min(days, 14) }, (_, i) => `${i + 1}-күн: ${i * goal + 1}–${Math.min(pages, (i + 1) * goal)} бет${i % 3 === 2 ? ' + күнделікке 3 сөйлем' : ''}`)
    return { role: 'assistant', content: `📅 «${b.title}» оқу жоспары (күніне ${goal} бет${b.pages ? '' : ', кітап көлемі шамамен 200 бет деп алынды'}):\n${lines.join('\n')}${days > 14 ? `\n…барлығы ${days} күн` : ''}\nСоңында тест тапсырып, ағашыңды өсір! 🌱`, links: [{ to: `/book/${b.id}`, label: b.title }] }
  }
  if (mode === 'quiz' || /тест|викторина|сұрақ/.test(t)) {
    const q = quizzes.filter((q) => !found.length || found.some((b) => b.id === q.book_id))
    if (q.length) return { role: 'assistant', content: found.length ? `«${found[0].title}» бойынша дайын тест бар! Өтіп көр:` : 'Міне, кітапхана тесттері. Біреуін таңда:', links: q.slice(0, 6).map((x) => ({ to: `/quiz/${x.id}`, label: x.title })) }
    return { role: 'assistant', content: 'Бұл кітапқа тест әлі құрастырылмаған. Мұғалімің немесе кітапханашы тест қоса алады.' }
  }
  if (found.length && /туралы|мазмұн|не жайлы|қысқаша/.test(t)) {
    const b = found[0]
    return { role: 'assistant', content: `📖 «${b.title}» — ${b.author}${b.year ? `, ${b.year}` : ''}.\n${b.summary}\nЖасы: ${b.age_min}–${b.age_max}.`, links: [{ to: `/book/${b.id}`, label: 'Кітап парақшасы' }] }
  }
  if (found.length) return { role: 'assistant', content: `Кітапханадан таптым (${found.length}):`, links: found.slice(0, 8).map((b) => ({ to: `/book/${b.id}`, label: `${b.title} — ${b.author}` })) }
  if (/сөз|мағына|түсіндір/.test(t)) return { role: 'assistant', content: 'Сөздің мағынасын дәл түсіндіру үшін толық ЖИ қызметі қажет. Әзірге «Қазақ әдеби тілінің сөздігін» немесе sozdikqor.kz сайтын пайдалана аласың.' }
  const cats = INTERESTS.filter(([re]) => re.test(t)).flatMap(([, c]) => c)
  const pool = books.filter((b) => !b.archived && b.age_min <= age && b.age_max >= age && (!cats.length || cats.includes(b.category)))
  const pick = [...pool].sort(() => Math.random() - 0.5).slice(0, 5)
  if (pick.length) return { role: 'assistant', content: `${cats.length ? 'Қызығушылығыңа' : 'Жасыңа'} сай кітапхана қорынан ұсынамын (${age} жас):`, links: pick.map((b) => ({ to: `/book/${b.id}`, label: `${b.title} — ${b.author}` })) }
  return { role: 'assistant', content: 'Кешір, түсінбедім 🦉 Мысалы: «ғарыш туралы кітап ұсын», «Көксерек туралы айтшы», «тест бер» деп жаз.' }
}

export default function Zerek() {
  const { profile, books, classes } = useApp()
  const grade = classes.find((c) => c.id === profile?.class_id)?.grade
  const age = grade ? grade + 6 : 12
  const [mode, setMode] = useState<Mode>('chat')
  const [character, setCharacter] = useState('Кішкентай ханзада')
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: `Сәлем${profile ? ', ' + profile.full_name.split(' ')[1] : ''}! Мен — Зерек, KITAP 52 кітапханасының ақылды үкісімін 🦉 Саған кітап ұсынайын ба, мазмұнын айтайын ба, әлде тест құрастырайын ба?` }])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [voice, setVoice] = useState(true)
  const [quizzes, setQuizzes] = useState<{ id: string; title: string; book_id: string | null }[]>([])
  const box = useRef<HTMLDivElement>(null)
  const recog = useRef<any>(null)
  useEffect(() => { rpc('list_quizzes').then(setQuizzes).catch(() => {}) }, [])
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }) }, [msgs])

  async function send(text = input) {
    if (!text.trim() || busy) return
    const next: Msg[] = [...msgs, { role: 'user', content: text.trim() }]
    setMsgs(next); setInput(''); setBusy(true)
    let reply: Msg
    try {
      if (!AI_ENABLED || !profile) throw new Error('offline')
      const content = await askZerek(next.slice(1).map(({ role, content }) => ({ role, content })), { age, mode, character: mode === 'character' ? character : undefined })
      reply = { role: 'assistant', content }
    } catch (e: any) {
      reply = offlineAnswer(text, books, age, quizzes, mode, profile?.daily_goal_pages ?? 20)
      if (e?.message && e.message !== 'offline') reply.content = `(ЖИ қызметі уақытша қолжетімсіз: ${e.message})\n` + reply.content
    }
    setMsgs((m) => [...m, reply]); setBusy(false)
    if (voice) speak(reply.content.replace(/[*#_`]/g, ''))
  }

  function toggleMic() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) { alert('Бұл браузер дауыстық енгізуді қолдамайды. Chrome немесе Edge пайдаланыңыз.'); return }
    if (listening) { recog.current?.stop(); return }
    const r = new SR(); r.lang = 'kk-KZ'; r.interimResults = false
    r.onresult = (e: any) => { const t = e.results[0][0].transcript; setInput(t); send(t) }
    r.onend = () => setListening(false); r.onerror = () => setListening(false)
    recog.current = r; r.start(); setListening(true)
  }

  const quick = mode === 'chat' ? ['Ғарыш туралы кітап ұсын', 'Көксерек туралы қысқаша айтшы', 'Детектив ұсын', '«Ахуал» сөзінің мағынасы?']
    : mode === 'quiz' ? ['Кішкентай ханзада бойынша тест', 'Абай жолы бойынша тест'] : mode === 'plan' ? ['Шал мен теңіз оқу жоспары', 'Робинзон Крузо оқу жоспары'] : ['Сен неге планетаңнан кеттің?', 'Түлкі саған не үйретті?']

  return (
    <div>
      <PageHeader emoji="🦉" title="Зерек — ЖИ кітапханашы" subtitle="Қазақ тілінде сөйлесетін, кітап ұсынатын, тест құрастыратын және оқу жоспарын жасайтын ақылды үкі." />
      {!AI_ENABLED && <div className="card mb-4 !py-3 text-sm bg-gold-400/15">ℹ️ Толық ЖИ қызметі әлі қосылмаған — Зерек кітапхана қоры бойынша жауап береді (ұсыныс, мазмұн, тест, оқу жоспары). Әкімші нұсқаулығындағы «ЖИ қосу» бөлімін қараңыз.</div>}
      <div className="grid lg:grid-cols-[280px_1fr] gap-5">
        <div className="card flex flex-col items-center text-center gap-3 bg-gradient-to-b from-navy-800 to-navy-950 text-white">
          <Owl size={190} talking={busy} listening={listening} />
          <div className="font-display text-2xl font-extrabold">Зерек</div>
          <div className="text-sm text-sky-100/80">Сенің жасың: ~{age}. Жауаптарым соған лайықталады.</div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} />Жауапты дауыстап оқу</label>
        </div>
        <div className="card flex flex-col h-[70vh]">
          <Tabs value={mode} onChange={setMode} items={[{ id: 'chat', label: '💬 Сөйлесу' }, { id: 'quiz', label: '🧠 Тест' }, { id: 'plan', label: '📅 Оқу жоспары' }, { id: 'character', label: '🎭 Кейіпкермен сұхбат' }]} />
          {mode === 'character' && (
            <div className="mb-3 rounded-2xl bg-violet-500/10 p-3 text-sm">
              <b>⚠️ Бұл — ЖИ симуляциясы.</b> Кейіпкердің жауаптарын жасанды интеллект шығарма негізінде құрастырады, олар автордың сөзі емес.
              <select className="input mt-2" value={character} onChange={(e) => setCharacter(e.target.value)}>
                {['Кішкентай ханзада', 'Абай (Мұхтар Әуезовтің романындағы бейнесі)', 'Ер Төстік', 'Алдар көсе', 'Робинзон Крузо', 'Шерлок Холмс', 'Қожа («Менің атым Қожа»)', 'Сантьяго («Шал мен теңіз»)'].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          )}
          <div ref={box} className="flex-1 overflow-auto space-y-3 pr-1">
            {msgs.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-3xl px-4 py-3 whitespace-pre-wrap ${m.role === 'user' ? 'bg-gradient-to-r from-navy-700 to-sky2-500 text-white rounded-br-md' : 'bg-white/80 dark:bg-white/10 rounded-bl-md'}`}>
                  {m.content}
                  {m.links && <div className="mt-2 flex flex-col gap-1">{m.links.map((l) => <Link key={l.to} to={l.to} className="text-sky2-500 font-semibold text-sm hover:underline">→ {l.label}</Link>)}</div>}
                  {m.role === 'assistant' && <button className="ml-2 align-middle opacity-60 hover:opacity-100" onClick={() => speak(m.content)} aria-label="Дауыстап оқу"><Volume2 size={14} /></button>}
                </div>
              </div>
            ))}
            {busy && <div className="text-slate-500 text-sm">Зерек ойланып жатыр… 🦉</div>}
          </div>
          <div className="flex gap-2 flex-wrap my-3">{quick.map((q) => <button key={q} className="chip hover:brightness-110" onClick={() => send(q)}>{q}</button>)}</div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send() }}>
            <button type="button" className={`btn-ghost !p-3 ${listening ? '!bg-emerald2-400/30' : ''}`} onClick={toggleMic} title="Дауыспен сұрау">{listening ? <MicOff size={18} /> : <Mic size={18} />}</button>
            <input className="input" placeholder="Зерекке сұрағыңды жаз…" value={input} onChange={(e) => setInput(e.target.value)} />
            <button className="btn-primary !px-4" disabled={busy}><Send size={18} /></button>
          </form>
        </div>
      </div>
    </div>
  )
}
