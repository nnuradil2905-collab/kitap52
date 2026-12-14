import { CheckCircle2, Download, Printer } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Empty, Field, Modal, Tabs } from '../components/ui'
import { db, rpc } from '../lib/api'
import { useAction, useApp, useLoad } from '../lib/store'
import type { Assignment, Diary, Profile, QuizAttempt, Reading, XpEvent } from '../lib/types'
import { exportXlsx, fmtDate, levelOf, MONTHS, printHtml, reportHtml } from '../lib/util'
import { PasswordChange } from './Student'
import { QuizBuilder } from './shared'

export default function TeacherCabinet({ embedded }: { embedded?: boolean }) {
  const { profile, classes, books, booksById } = useApp()
  const mine = classes.filter((c) => c.teacher_id === profile!.id)
  const avail = mine.length ? mine : profile!.role === 'teacher' ? [] : classes
  const [cid, setCid] = useState('')
  const classId = cid || avail[0]?.id || ''
  const cls = classes.find((c) => c.id === classId)
  const [tab, setTab] = useState<'students' | 'assign' | 'diary' | 'quiz' | 'analytics' | 'settings'>('students')
  const [data, reload] = useLoad(async () => {
    if (!classId) return null
    const students = (await db.list<Profile>('profiles', { eq: { class_id: classId, role: 'student' } })).filter((s) => s.active)
    const ids = students.map((s) => s.id)
    if (!ids.length) return { students, reads: [], diary: [], xp: [], attempts: [], asg: [] as Assignment[] }
    const [reads, diary, xp, attempts, asg] = await Promise.all([
      db.list<Reading>('readings', { in: ['user_id', ids] }), db.list<Diary>('diary', { in: ['user_id', ids], order: ['day', false] }),
      db.list<XpEvent>('xp_events', { in: ['user_id', ids] }), db.list<QuizAttempt>('quiz_attempts', { in: ['user_id', ids] }),
      db.list<Assignment>('assignments', { eq: { class_id: classId }, order: ['created_at', false] }),
    ])
    return { students, reads, diary, xp, attempts, asg }
  }, [classId])
  const [confirm, setConfirm] = useState<Profile | null>(null)
  const { busy, run } = useAction()

  const rows = useMemo(() => (data?.students ?? []).map((s) => {
    const r = data!.reads.filter((x) => x.user_id === s.id); const d = data!.diary.filter((x) => x.user_id === s.id)
    const at = data!.attempts.filter((x) => x.user_id === s.id)
    const last = [...d.map((x) => x.day), ...at.map((x) => x.created_at.slice(0, 10))].sort().pop()
    return { s, books: r.length, pages: d.reduce((a, x) => a + x.pages, 0), quizzes: at.filter((x) => x.passed).length, avg: at.length ? Math.round((at.reduce((a, x) => a + x.score / x.total, 0) / at.length) * 100) : null, last }
  }).sort((a, b) => b.s.xp - a.s.xp), [data])

  const dynamics = useMemo(() => {
    const y = new Date().getFullYear()
    return MONTHS.map((m, i) => ({ m: m.slice(0, 3), books: (data?.reads ?? []).filter((r) => { const d = new Date(r.created_at); return d.getFullYear() === y && d.getMonth() === i }).length,
      pages: (data?.diary ?? []).filter((r) => { const d = new Date(r.day); return d.getFullYear() === y && d.getMonth() === i }).reduce((s, x) => s + x.pages, 0) }))
  }, [data])

  function report(kind: 'xlsx' | 'pdf', one?: (typeof rows)[number]) {
    const list = one ? [one] : rows
    const cols = ['Оқушы', 'XP', 'Деңгей', 'Оқылған кітап', 'Бет (күнделік)', 'Өткен тест', 'Орташа нәтиже %', 'Соңғы белсенділік']
    const body = list.map((r) => [r.s.full_name, r.s.xp, levelOf(r.s.xp).name, r.books, r.pages, r.quizzes, r.avg ?? '—', r.last ? fmtDate(r.last) : '—'])
    const title = one ? `Оқушы есебі: ${one.s.full_name}` : `${cls?.grade} «${cls?.letter}» сыныбының оқу есебі`
    if (kind === 'xlsx') exportXlsx(one ? `esep-${one.s.login}` : `esep-${cls?.grade}${cls?.letter}`, { 'Есеп': body.map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]]))) })
    else {
      let extra = ''
      if (one) { const titles = data!.reads.filter((x) => x.user_id === one.s.id).map((x) => [booksById.get(x.book_id)?.title ?? '', fmtDate(x.created_at), x.method === 'quiz' ? 'Тест' : 'Растау']); extra = reportHtml('Оқылған кітаптар', '', ['Кітап', 'Күні', 'Тәсілі'], titles) }
      printHtml(title, reportHtml(title, 'KITAP 52', cols, body) + extra)
    }
  }

  if (!avail.length) return <Empty emoji="🏫" text="Сізге әлі сынып бекітілмеген. Әкімші «Сыныптар» бөлімінде сынып жетекшісі етіп тағайындайды." />
  return (
    <div>
      {!embedded && <h1 className="h2 mb-4">👩‍🏫 Мұғалім кабинеті</h1>}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <select className="input !w-auto" value={classId} onChange={(e) => setCid(e.target.value)}>{avail.map((c) => <option key={c.id} value={c.id}>{c.grade} «{c.letter}» сынып</option>)}</select>
        <button className="btn-ghost" onClick={() => report('xlsx')}><Download size={16} />Сынып есебі (Excel)</button>
        <button className="btn-ghost" onClick={() => report('pdf')}><Printer size={16} />Сынып есебі (PDF)</button>
      </div>
      <Tabs value={tab} onChange={setTab} items={[{ id: 'students', label: '👥 Оқушылар' }, { id: 'assign', label: '📋 Тапсырма және ұсыныс' }, { id: 'diary', label: '📔 Күнделіктер' }, { id: 'quiz', label: '🧠 Тест құрастыру' }, { id: 'analytics', label: '📈 Талдау' }, ...(embedded ? [] : [{ id: 'settings' as const, label: '⚙️ Баптаулар' }])]} />

      {tab === 'students' && <div className="card overflow-x-auto">
        <table className="table"><thead><tr><th>#</th><th>Оқушы</th><th>XP</th><th>Кітап</th><th>Бет</th><th>Тест</th><th>Орт. %</th><th>Соңғы белсенділік</th><th></th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={r.s.id}><td>{i + 1}</td><td>{r.s.avatar} {r.s.full_name}</td><td className="font-bold">{r.s.xp}</td><td>{r.books}</td><td>{r.pages}</td><td>{r.quizzes}</td><td>{r.avg ?? '—'}</td>
            <td className={!r.last || Date.now() - new Date(r.last).getTime() > 14 * 864e5 ? 'text-rose-500' : ''}>{r.last ? fmtDate(r.last) : 'белсенділік жоқ'}</td>
            <td className="whitespace-nowrap"><button className="btn-ghost !py-1 !px-2 text-xs" onClick={() => setConfirm(r.s)}>Растау / XP</button><button className="btn-ghost !py-1 !px-2 text-xs" onClick={() => report('pdf', r)}>Есеп</button></td></tr>)}</tbody></table>
        {!rows.length && <p className="text-slate-500 text-center py-6">Сыныпта тіркелген оқушы жоқ.</p>}
      </div>}

      {tab === 'assign' && <AssignForms classId={classId} students={data?.students ?? []} asg={data?.asg ?? []} reload={reload} />}
      {tab === 'diary' && <div className="space-y-3">{(data?.diary ?? []).slice(0, 60).map((d) => <DiaryCheck key={d.id} d={d} name={data!.students.find((s) => s.id === d.user_id)?.full_name ?? ''} book={d.book_id ? booksById.get(d.book_id)?.title : undefined} reload={reload} />)}{!data?.diary.length && <Empty text="Күнделік жазбалары жоқ." />}</div>}
      {tab === 'quiz' && <div className="card"><QuizBuilder /></div>}
      {tab === 'analytics' && <div className="space-y-5">
        <div className="card h-80"><h3 className="font-bold mb-2">Сыныптың оқу динамикасы ({new Date().getFullYear()})</h3>
          <ResponsiveContainer height="88%"><LineChart data={dynamics}><CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="m" fontSize={11} /><YAxis yAxisId="l" fontSize={11} /><YAxis yAxisId="r" orientation="right" fontSize={11} /><Tooltip /><Legend />
            <Line yAxisId="l" type="monotone" dataKey="books" name="Оқылған кітап" stroke="#2ee6a6" strokeWidth={3} /><Line yAxisId="r" type="monotone" dataKey="pages" name="Беттер" stroke="#22b4e6" strokeWidth={3} /></LineChart></ResponsiveContainer></div>
        <div className="grid sm:grid-cols-3 gap-3">
          <div className="card text-center"><div className="text-3xl font-extrabold">{data?.reads.length ?? 0}</div><div className="text-sm text-slate-500">сынып оқыған кітап</div></div>
          <div className="card text-center"><div className="text-3xl font-extrabold">{rows.length ? Math.round(rows.reduce((s, r) => s + r.books, 0) / rows.length * 10) / 10 : 0}</div><div className="text-sm text-slate-500">бір оқушыға орта есеппен</div></div>
          <div className="card text-center"><div className="text-3xl font-extrabold text-rose-500">{rows.filter((r) => !r.last || Date.now() - new Date(r.last).getTime() > 14 * 864e5).length}</div><div className="text-sm text-slate-500">14 күн белсенді емес</div></div>
        </div>
      </div>}
      {tab === 'settings' && <PasswordChange />}

      <Modal open={!!confirm} onClose={() => setConfirm(null)} title={`${confirm?.full_name}`}>
        {confirm && <ConfirmForm student={confirm} books={books.map((b) => ({ id: b.id, title: b.title }))} busy={busy} run={run} done={() => { setConfirm(null); reload() }} />}
      </Modal>
    </div>
  )
}

export function ConfirmForm({ student, books, busy, run, done }: { student: Profile; books: { id: string; title: string }[]; busy: boolean; run: any; done: () => void }) {
  const [book, setBook] = useState(books[0]?.id ?? '')
  return (
    <div className="space-y-4">
      <div><div className="font-bold mb-2">✅ Кітапты оқығанын растау</div>
        <p className="text-xs text-slate-500 mb-2">Оқушымен кітап бойынша әңгімелескеннен кейін растаңыз — білім ағашы өседі.</p>
        <select className="input mb-2" value={book} onChange={(e) => setBook(e.target.value)}>{books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</select>
        <button className="btn-emerald w-full" disabled={busy} onClick={() => run(async () => { await rpc('confirm_reading', { target: student.id, book }); done() }, 'Оқу расталды')}><CheckCircle2 size={16} />Растау</button></div>
      <div><div className="font-bold mb-2">🎬 Ұпай беру</div>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-ghost" disabled={busy} onClick={() => run(async () => { const p = await rpc('grant_xp', { target: student.id, kind: 'booktrailer', ref: book }); if (!p) throw new Error('Бұл кітапқа буктрейлер үшін ұпай бұрын берілген'); done() }, 'Буктрейлер үшін +150 XP')}>Буктрейлер (+150)</button>
          <button className="btn-ghost" disabled={busy} onClick={() => run(async () => { const ym = `${new Date().getFullYear()}-${new Date().getMonth() + 1}`; const p = await rpc('grant_xp', { target: student.id, kind: 'monthly', ref: ym }); if (!p) throw new Error('Осы айдың тапсырмасы үшін ұпай бұрын берілген'); done() }, 'Айлық тапсырма +200 XP')}>Айлық тапсырма (+200)</button>
        </div></div>
    </div>
  )
}

function AssignForms({ classId, students, asg, reload }: { classId: string; students: Profile[]; asg: Assignment[]; reload: () => void }) {
  const { books, booksById, profile } = useApp()
  const { busy, run } = useAction()
  const [a, setA] = useState({ title: '', book_id: '', note: '', due_at: '' })
  const [r, setR] = useState({ book_id: books[0]?.id ?? '', to: 'class', note: '' })
  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <form className="card" onSubmit={(e) => { e.preventDefault(); run(async () => { await db.insert('assignments', { teacher_id: profile!.id, class_id: classId, title: a.title, book_id: a.book_id || null, note: a.note || null, due_at: a.due_at || null }); for (const s of students) await db.insert('notifications', { user_id: s.id, title: 'Жаңа оқу тапсырмасы', body: a.title, read: false }).catch(() => {}); setA({ title: '', book_id: '', note: '', due_at: '' }); reload() }, 'Тапсырма берілді') }}>
        <h3 className="font-bold mb-3">📋 Кітап оқуға тапсырма беру</h3>
        <Field label="Тапсырма"><input className="input" required value={a.title} onChange={(e) => setA({ ...a, title: e.target.value })} placeholder="мысалы: «Көксерек» әңгімесін оқып, кейіпкерге хат жаз" /></Field>
        <Field label="Кітап"><select className="input" value={a.book_id} onChange={(e) => setA({ ...a, book_id: e.target.value })}><option value="">—</option>{books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</select></Field>
        <Field label="Түсіндірме"><textarea className="input" value={a.note} onChange={(e) => setA({ ...a, note: e.target.value })} /></Field>
        <Field label="Мерзімі"><input type="date" className="input" value={a.due_at} onChange={(e) => setA({ ...a, due_at: e.target.value })} /></Field>
        <button className="btn-primary w-full" disabled={busy}>Беру</button>
        <div className="mt-4 space-y-2">{asg.map((x) => <div key={x.id} className="flex justify-between items-start text-sm border-t border-slate-200/50 dark:border-white/10 pt-2"><div><b>{x.title}</b>{x.book_id && <div className="text-slate-500">{booksById.get(x.book_id)?.title}</div>}<div className="text-xs">{x.due_at ? 'Мерзімі: ' + fmtDate(x.due_at) : ''}</div></div>
          <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => run(async () => { await db.remove('assignments', { id: x.id }); reload() }, 'Жойылды')}>Жою</button></div>)}</div>
      </form>
      <form className="card self-start" onSubmit={(e) => { e.preventDefault(); run(async () => { await db.insert('recommendations', { from_id: profile!.id, book_id: r.book_id, note: r.note || null, to_class: r.to === 'class' ? classId : null, to_user: r.to === 'class' ? null : r.to }); setR({ ...r, note: '' }) }, 'Ұсыныс жіберілді') }}>
        <h3 className="font-bold mb-3">💡 Кітап ұсыну</h3>
        <Field label="Кітап"><select className="input" value={r.book_id} onChange={(e) => setR({ ...r, book_id: e.target.value })}>{books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</select></Field>
        <Field label="Кімге"><select className="input" value={r.to} onChange={(e) => setR({ ...r, to: e.target.value })}><option value="class">Бүкіл сыныпқа</option>{students.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select></Field>
        <Field label="Неге ұсынасыз?"><textarea className="input" value={r.note} onChange={(e) => setR({ ...r, note: e.target.value })} /></Field>
        <button className="btn-primary w-full" disabled={busy}>Ұсыну</button>
      </form>
    </div>
  )
}

function DiaryCheck({ d, name, book, reload }: { d: Diary; name: string; book?: string; reload: () => void }) {
  const [c, setC] = useState(d.teacher_comment ?? '')
  const { run } = useAction()
  return (
    <div className="card !p-4">
      <div className="flex justify-between text-sm"><b>{name}</b><span>{fmtDate(d.day)} · {d.pages} бет</span></div>
      {book && <div className="text-sm text-sky2-500">📖 {book}</div>}<p className="my-1">{d.note || <i className="text-slate-400">жазба жоқ</i>}</p>
      <div className="flex gap-2"><input className="input !py-1.5 text-sm" placeholder="Пікір қалдыру…" value={c} onChange={(e) => setC(e.target.value)} />
        <button className="btn-ghost !py-1.5 text-sm" onClick={() => run(async () => { await db.update('diary', { id: d.id }, { teacher_comment: c }); reload() }, 'Пікір сақталды')}>Сақтау</button></div>
    </div>
  )
}
