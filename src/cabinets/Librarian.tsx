import { Archive, ArchiveRestore, Download, Edit3, Plus, Printer, QrCode, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookCover, Empty, Field, Modal, Tabs } from '../components/ui'
import { CATEGORIES } from '../data/seed'
import { db, rpc, uploadFile } from '../lib/api'
import { useAction, useApp, useLoad } from '../lib/store'
import type { Book, Certificate, Copy, EventRow, Loan, Mystery, News, Profile, Quiz, Reservation, Review } from '../lib/types'
import { exportXlsx, fmtDate, fmtDateTime, printHtml, qrDataUrl, readXlsx, reportHtml, templateXlsx } from '../lib/util'
import { PasswordChange } from './Student'
import { parseCode, printCertificate, QuizBuilder, RegisterUsers, Scanner, UsersTable, useReportPeriods } from './shared'

export type LibTab = 'circ' | 'books' | 'copies' | 'res' | 'readers' | 'quizzes' | 'news' | 'events' | 'certs' | 'reviews' | 'mystery' | 'reports' | 'settings'
export const LIB_TABS: { id: LibTab; label: string }[] = [
  { id: 'circ', label: '🔄 Беру / қабылдау' }, { id: 'books', label: '📚 Кітаптар' }, { id: 'copies', label: '🏷️ Даналар және QR' }, { id: 'res', label: '🔖 Брондар' },
  { id: 'readers', label: '👥 Оқырмандар' }, { id: 'quizzes', label: '🧠 Тесттер' }, { id: 'news', label: '📰 Жаңалықтар' }, { id: 'events', label: '📅 Іс-шаралар, байқаулар' },
  { id: 'certs', label: '📜 Сертификаттар' }, { id: 'reviews', label: '💬 Пікірлер' }, { id: 'mystery', label: '🎁 Құпия кітап' }, { id: 'reports', label: '📊 Есептер' },
]

export default function LibrarianCabinet({ embedded }: { embedded?: boolean }) {
  const [tab, setTab] = useState<LibTab>('circ')
  return (
    <div>
      {!embedded && <h1 className="h2 mb-4">📚 Кітапханашы кабинеті</h1>}
      <Tabs value={tab} onChange={setTab} items={[...LIB_TABS, ...(embedded ? [] : [{ id: 'settings' as const, label: '⚙️ Баптаулар' }])]} />
      <LibPanel tab={tab} />
    </div>
  )
}
export function LibPanel({ tab }: { tab: LibTab }) {
  switch (tab) {
    case 'circ': return <Circulation />
    case 'books': return <BooksAdmin />
    case 'copies': return <CopiesAdmin />
    case 'res': return <Reservations />
    case 'readers': return <Readers />
    case 'quizzes': return <QuizzesAdmin />
    case 'news': return <NewsAdmin />
    case 'events': return <EventsAdmin />
    case 'certs': return <CertsAdmin />
    case 'reviews': return <ReviewsAdmin />
    case 'mystery': return <MysteryAdmin />
    case 'reports': return <Reports />
    case 'settings': return <PasswordChange />
  }
}

function useStudents() { return useLoad(() => db.list<Profile>('profiles', { eq: { role: 'student' }, order: ['full_name', true] }), []) }

// ───────── Беру / қабылдау ─────────
function Circulation() {
  const { booksById, school } = useApp()
  const [students] = useStudents()
  const [loans, reloadLoans] = useLoad(() => db.list<Loan>('loans', { eq: { returned_at: null }, order: ['due_at', true] }), [])
  const [copies, reloadCopies] = useLoad(() => db.list<Copy>('book_copies'), [])
  const [student, setStudent] = useState('')
  const [sq, setSq] = useState('')
  const [inv, setInv] = useState('')
  const [days, setDays] = useState(school.loan_days ?? 14)
  const [ret, setRet] = useState('')
  const { busy, run } = useAction()
  const st = students?.find((s) => s.id === student)
  const name = (id: string) => students?.find((s) => s.id === id)?.full_name ?? '—'
  const copyOf = (id: string) => copies?.find((c) => c.id === id)
  const overdue = (loans ?? []).filter((l) => new Date(l.due_at) < new Date())
  const reload = () => { reloadLoans(); reloadCopies() }

  function scanStudent(t: string) { const c = parseCode(t); if (c.user) setStudent(c.user) }
  function scanBook(t: string, set: (v: string) => void) {
    const c = parseCode(t)
    if (c.inventory) set(c.inventory)
    else if (c.book) { const free = copies?.find((x) => x.book_id === c.book && x.status === 'available'); if (free) set(free.inventory_no); else alert('Бұл кітаптың бос данасы жоқ') }
  }
  return (
    <div className="space-y-5">
      <div className="grid lg:grid-cols-2 gap-5">
        <form className="card" onSubmit={(e) => { e.preventDefault(); run(async () => { await rpc('issue_loan', { student, inventory: inv.trim(), days }); setInv(''); reload() }, 'Кітап берілді') }}>
          <h3 className="font-bold text-lg mb-3">📤 Кітап беру</h3>
          <div className="label">1. Оқушы (QR билет немесе іздеу)</div>
          <div className="flex gap-2 mb-2"><Scanner onScan={scanStudent} label="Билетті сканерлеу" /><input className="input" placeholder="Аты немесе логин…" value={sq} onChange={(e) => setSq(e.target.value)} /></div>
          <select className="input mb-3" required value={student} onChange={(e) => setStudent(e.target.value)} size={4}>
            {(students ?? []).filter((s) => s.active && `${s.full_name} ${s.login} ${s.reader_card_no}`.toLowerCase().includes(sq.toLowerCase())).slice(0, 50).map((s) => <option key={s.id} value={s.id}>{s.full_name} · {s.reader_card_no}</option>)}
          </select>
          {st && <div className="chip mb-3">✓ {st.full_name}</div>}
          <div className="label">2. Кітап данасы (инвентарлық нөмір немесе QR)</div>
          <div className="flex gap-2 mb-3"><Scanner onScan={(t) => scanBook(t, setInv)} label="Кітапты сканерлеу" /><input className="input font-mono" required placeholder="INV-0001" value={inv} onChange={(e) => setInv(e.target.value)} /></div>
          {inv && copies && (() => { const c = copies.find((x) => x.inventory_no === inv.trim()); return c ? <div className="text-sm mb-3">📗 {booksById.get(c.book_id)?.title} · <b>{c.status === 'available' ? 'бос' : c.status}</b></div> : <div className="text-sm text-rose-500 mb-3">Мұндай дана табылмады</div> })()}
          <Field label="Мерзімі (күн)"><input type="number" min={1} max={90} className="input" value={days} onChange={(e) => setDays(+e.target.value)} /></Field>
          <button className="btn-primary w-full" disabled={busy || !student}>Беру</button>
        </form>
        <form className="card self-start" onSubmit={(e) => { e.preventDefault(); run(async () => { await rpc('return_loan', { inventory: ret.trim() }); setRet(''); reload() }, 'Кітап қабылданды') }}>
          <h3 className="font-bold text-lg mb-3">📥 Кітапты қабылдау</h3>
          <div className="flex gap-2 mb-3"><Scanner onScan={(t) => { const c = parseCode(t); if (c.inventory) setRet(c.inventory) }} label="Сканерлеу" /><input className="input font-mono" required placeholder="Инвентарлық нөмір" value={ret} onChange={(e) => setRet(e.target.value)} /></div>
          <button className="btn-emerald w-full" disabled={busy}>Қабылдау</button>
          <p className="text-xs text-slate-500 mt-3">Кеңес: телефон камерасымен алдымен оқушының билетіндегі QR-ды, содан кейін кітап данасының жапсырмасындағы QR-ды сканерлеңіз.</p>
        </form>
      </div>
      <div className="card overflow-x-auto">
        <div className="flex justify-between items-center mb-3"><h3 className="font-bold text-lg">📗 Қолдағы кітаптар ({loans?.length ?? 0}) · <span className="text-rose-500">мерзімі өткен: {overdue.length}</span></h3>
          <button className="btn-ghost text-sm" onClick={() => exportXlsx('merzimi-otken', { 'Мерзімі өткен': overdue.map((l) => ({ 'Оқушы': name(l.user_id), 'Кітап': booksById.get(l.book_id)?.title, 'Инв.': copyOf(l.copy_id)?.inventory_no, 'Мерзімі': fmtDate(l.due_at) })) })}><Download size={14} />Мерзімі өткендер</button></div>
        <table className="table"><thead><tr><th>Оқушы</th><th>Кітап</th><th>Инв. №</th><th>Берілді</th><th>Мерзімі</th><th></th></tr></thead>
          <tbody>{(loans ?? []).map((l) => { const late = new Date(l.due_at) < new Date(); return (
            <tr key={l.id} className={late ? 'bg-rose-500/10' : ''}><td>{name(l.user_id)}</td><td>{booksById.get(l.book_id)?.title}</td><td className="font-mono text-xs">{copyOf(l.copy_id)?.inventory_no}</td><td>{fmtDate(l.issued_at)}</td>
              <td className={late ? 'text-rose-500 font-bold' : ''}>{fmtDate(l.due_at)}{l.extended_count ? ` (+${l.extended_count})` : ''}</td>
              <td className="whitespace-nowrap"><button className="btn-ghost !py-1 !px-2 text-xs" onClick={() => run(async () => { await rpc('extend_loan', { lid: l.id, days: 7 }); reload() }, 'Мерзім 7 күнге ұзартылды')}>+7 күн</button>
                <button className="btn-ghost !py-1 !px-2 text-xs" onClick={() => run(async () => { await rpc('return_loan', { inventory: copyOf(l.copy_id)!.inventory_no }); reload() }, 'Қабылданды')}>Қабылдау</button></td></tr>) })}</tbody></table>
      </div>
    </div>
  )
}

// ───────── Кітаптар ─────────
const EMPTY: Partial<Book> = { title: '', author: '', category: CATEGORIES[0], year: null, pages: null, age_min: 7, age_max: 18, language: 'қазақ', summary: '', ebook_permitted: false, archived: false }
function BooksAdmin() {
  const { books, reloadBooks } = useApp()
  const [q, setQ] = useState('')
  const [showArch, setShowArch] = useState(false)
  const [edit, setEdit] = useState<Partial<Book> | null>(null)
  const { busy, run } = useAction()
  const list = books.filter((b) => b.archived === showArch && `${b.title} ${b.author}`.toLowerCase().includes(q.toLowerCase()))

  async function importX(f: File) {
    const rows = await readXlsx(f)
    const recs = rows.map((r) => ({ title: String(r['Атауы'] ?? '').trim(), author: String(r['Автор'] ?? '').trim(), category: CATEGORIES.includes(r['Санат']) ? r['Санат'] : 'Әлем әдебиеті',
      year: Number(r['Жылы']) || null, pages: Number(r['Бет']) || null, age_min: Number(r['Жас (бастап)']) || 7, age_max: Number(r['Жас (дейін)']) || 18,
      language: String(r['Тілі'] || 'қазақ'), summary: String(r['Мазмұны'] ?? ''), isbn: String(r['ISBN'] ?? '') || null, ebook_permitted: false, archived: false })).filter((r) => r.title && r.author)
    if (!recs.length) throw new Error('Жарамды жол жоқ — үлгі файлды пайдаланыңыз')
    await db.insert('books', recs); await reloadBooks()
    return recs.length
  }
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        <button className="btn-primary" onClick={() => setEdit({ ...EMPTY })}><Plus size={16} />Кітап қосу</button>
        <input className="input !w-64" placeholder="Іздеу…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-ghost" onClick={() => setShowArch(!showArch)}>{showArch ? 'Белсенді кітаптар' : 'Архив'}</button>
        <button className="btn-ghost" onClick={() => exportXlsx('kitap52-katalog', { 'Каталог': books.map((b) => ({ 'Атауы': b.title, 'Автор': b.author, 'Санат': b.category, 'Жылы': b.year, 'Бет': b.pages, 'Жас (бастап)': b.age_min, 'Жас (дейін)': b.age_max, 'Тілі': b.language, 'ISBN': b.isbn, 'Мазмұны': b.summary, 'Архив': b.archived ? 'иә' : '' })) })}><Download size={16} />Excel экспорт</button>
        <button className="btn-ghost" onClick={() => templateXlsx('kitap-import-ulgi.xlsx', ['Атауы', 'Автор', 'Санат', 'Жылы', 'Бет', 'Жас (бастап)', 'Жас (дейін)', 'Тілі', 'ISBN', 'Мазмұны'], ['Көксерек', 'Мұхтар Әуезов', 'Қазақ әдебиеті', 1929, 48, 11, 18, 'қазақ', '', 'Қысқаша мазмұны'])}>Импорт үлгісі</button>
        <label className="btn-ghost cursor-pointer"><Upload size={16} />Excel импорт<input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) run(async () => { const n = await importX(f); return n }, 'Кітаптар импортталды'); e.target.value = '' }} /></label>
      </div>
      <div className="card overflow-x-auto">
        <table className="table"><thead><tr><th></th><th>Атауы</th><th>Автор</th><th>Санат</th><th>Жылы</th><th>Файлдар</th><th></th></tr></thead>
          <tbody>{list.map((b) => <tr key={b.id}>
            <td className="w-12"><BookCover book={b} tilt={false} className="w-10" /></td><td className="font-semibold">{b.title}</td><td>{b.author}</td><td className="text-xs">{b.category}</td><td>{b.year ?? '—'}</td>
            <td className="text-xs">{b.ebook_url ? `📄${b.ebook_format?.toUpperCase()}${b.ebook_permitted ? '✓' : '🔒'}` : ''} {b.audio_url ? '🎧' : ''} {b.video_url ? '🎬' : ''}</td>
            <td className="whitespace-nowrap"><button className="btn-ghost !p-2" onClick={() => setEdit(b)} title="Өзгерту"><Edit3 size={14} /></button>
              <button className="btn-ghost !p-2" title={b.archived ? 'Архивтен шығару' : 'Архивтеу'} onClick={() => run(async () => { await db.update('books', { id: b.id }, { archived: !b.archived }); await reloadBooks() }, b.archived ? 'Қалпына келтірілді' : 'Архивке жіберілді')}>{b.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}</button></td>
          </tr>)}</tbody></table>
        {!list.length && <p className="text-center text-slate-500 py-6">Кітап жоқ.</p>}
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Кітапты өзгерту' : 'Жаңа кітап'} wide>
        {edit && <BookForm b={edit} busy={busy} onSave={(b) => run(async () => {
          const { id, created_at, ...rest } = b as Book
          if (id) await db.update('books', { id }, rest); else await db.insert('books', rest)
          await reloadBooks(); setEdit(null)
        }, 'Кітап сақталды')} />}
      </Modal>
    </div>
  )
}

function BookForm({ b: init, onSave, busy }: { b: Partial<Book>; onSave: (b: Partial<Book>) => void; busy: boolean }) {
  const [b, setB] = useState(init)
  const [up, setUp] = useState('')
  const { toast } = useApp()
  const set = (p: Partial<Book>) => setB((x) => ({ ...x, ...p }))
  async function upload(kind: 'covers' | 'ebooks' | 'audio' | 'media', f: File, field: keyof Book) {
    try {
      setUp(kind); const url = await uploadFile(kind, f)
      const p: Partial<Book> = { [field]: url } as any
      if (kind === 'ebooks') p.ebook_format = f.name.toLowerCase().endsWith('.epub') ? 'epub' : 'pdf'
      set(p); toast('Файл жүктелді')
    } catch (e: any) { toast(e.message, 'err') } finally { setUp('') }
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(b) }} className="grid md:grid-cols-[160px_1fr] gap-5">
      <div><BookCover book={{ title: b.title || 'Атауы', author: b.author || 'Автор', cover_url: b.cover_url ?? null, category: b.category ?? '' }} />
        <label className="btn-ghost w-full mt-2 text-xs cursor-pointer">{up === 'covers' ? 'Жүктелуде…' : 'Мұқаба жүктеу'}<input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload('covers', e.target.files[0], 'cover_url')} /></label>
        {b.cover_url && <button type="button" className="text-xs text-rose-500 mt-1" onClick={() => set({ cover_url: null })}>Мұқабаны алып тастау</button>}</div>
      <div>
        <div className="grid sm:grid-cols-2 gap-x-3">
          <Field label="Атауы *"><input className="input" required value={b.title} onChange={(e) => set({ title: e.target.value })} /></Field>
          <Field label="Автор *"><input className="input" required value={b.author} onChange={(e) => set({ author: e.target.value })} /></Field>
          <Field label="Санат"><select className="input" value={b.category} onChange={(e) => set({ category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Оқу тілі"><input className="input" value={b.language} onChange={(e) => set({ language: e.target.value })} /></Field>
          <Field label="Шыққан жылы"><input type="number" className="input" value={b.year ?? ''} onChange={(e) => set({ year: e.target.value ? +e.target.value : null })} /></Field>
          <Field label="Бет саны"><input type="number" className="input" value={b.pages ?? ''} onChange={(e) => set({ pages: e.target.value ? +e.target.value : null })} /></Field>
          <Field label="Жасы (бастап)"><input type="number" className="input" value={b.age_min} onChange={(e) => set({ age_min: +e.target.value })} /></Field>
          <Field label="Жасы (дейін)"><input type="number" className="input" value={b.age_max} onChange={(e) => set({ age_max: +e.target.value })} /></Field>
          <Field label="ISBN"><input className="input" value={b.isbn ?? ''} onChange={(e) => set({ isbn: e.target.value || null })} /></Field>
          <Field label="Бейнетаныстырылым (YouTube сілтемесі)"><input className="input" value={b.video_url ?? ''} onChange={(e) => set({ video_url: e.target.value || null })} /></Field>
        </div>
        <Field label="Қысқаша мазмұны"><textarea className="input min-h-[80px]" value={b.summary ?? ''} onChange={(e) => set({ summary: e.target.value })} /></Field>
        <div className="grid sm:grid-cols-2 gap-3 mb-3">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 p-3"><div className="label">📄 Электронды кітап (PDF / EPUB)</div>
            <label className="btn-ghost text-xs cursor-pointer">{up === 'ebooks' ? 'Жүктелуде…' : 'Файл таңдау'}<input type="file" accept=".pdf,.epub" className="hidden" onChange={(e) => e.target.files?.[0] && upload('ebooks', e.target.files[0], 'ebook_url')} /></label>
            {b.ebook_url && <div className="text-xs mt-1">✓ {b.ebook_format?.toUpperCase()} жүктелген <button type="button" className="text-rose-500 ml-2" onClick={() => set({ ebook_url: null, ebook_format: null })}>алып тастау</button></div>}
            <label className="flex gap-2 text-xs mt-2"><input type="checkbox" checked={!!b.ebook_permitted} onChange={(e) => set({ ebook_permitted: e.target.checked })} /><span>Толық мәтінді онлайн оқуға <b>құқықтық рұқсат бар</b> (қоғамдық игілік, ашық лицензия немесе құқық иесінің келісімі)</span></label></div>
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 p-3"><div className="label">🎧 Аудиокітап / аудиоүзінді</div>
            <label className="btn-ghost text-xs cursor-pointer">{up === 'audio' ? 'Жүктелуде…' : 'Аудио таңдау'}<input type="file" accept="audio/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload('audio', e.target.files[0], 'audio_url')} /></label>
            {b.audio_url && <div className="text-xs mt-1">✓ жүктелген <button type="button" className="text-rose-500 ml-2" onClick={() => set({ audio_url: null })}>алып тастау</button></div>}</div>
        </div>
        <button className="btn-primary w-full" disabled={busy || !!up}>Сақтау</button>
      </div>
    </form>
  )
}

// ───────── Даналар ─────────
function CopiesAdmin() {
  const { books, booksById } = useApp()
  const [copies, reload] = useLoad(() => db.list<Copy>('book_copies', { order: ['inventory_no', true] }), [])
  const [book, setBook] = useState(books[0]?.id ?? '')
  const [n, setN] = useState(1)
  const [prefix, setPrefix] = useState('INV-')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string[]>([])
  const { busy, run } = useAction()
  async function add() {
    const nums = (copies ?? []).map((c) => parseInt(c.inventory_no.replace(/\D/g, ''), 10)).filter((x) => !isNaN(x))
    let next = (nums.length ? Math.max(...nums) : 0) + 1
    const rows = Array.from({ length: n }, () => ({ book_id: book, inventory_no: `${prefix}${String(next++).padStart(5, '0')}`, status: 'available' }))
    await db.insert('book_copies', rows); reload()
  }
  async function labels(list: Copy[]) {
    const items = await Promise.all(list.map(async (c) => `<div class="l"><img src="${await qrDataUrl('K52C:' + c.inventory_no, 160)}"><div><b>${booksById.get(c.book_id)?.title ?? ''}</b><br>${c.inventory_no}<br><small>KITAP 52</small></div></div>`))
    printHtml('Дана жапсырмалары', `<style>.g{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm}.l{display:flex;gap:3mm;align-items:center;border:1px dashed #94a3b8;padding:3mm;font-size:11px;break-inside:avoid}.l img{width:24mm;height:24mm}</style><div class="g">${items.join('')}</div>`)
  }
  const list = (copies ?? []).filter((c) => `${c.inventory_no} ${booksById.get(c.book_id)?.title}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="space-y-5">
      <div className="card flex flex-wrap items-end gap-3">
        <Field label="Кітап"><select className="input !w-72" value={book} onChange={(e) => setBook(e.target.value)}>{books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</select></Field>
        <Field label="Дана саны"><input type="number" min={1} max={200} className="input !w-24" value={n} onChange={(e) => setN(+e.target.value)} /></Field>
        <Field label="Нөмір префиксі"><input className="input !w-28" value={prefix} onChange={(e) => setPrefix(e.target.value)} /></Field>
        <button className="btn-primary mb-3" disabled={busy} onClick={() => run(add, 'Даналар қосылды, инвентарлық нөмірлер берілді')}><Plus size={16} />Қосу</button>
        <Link to="/qr-print" className="btn-ghost mb-3"><QrCode size={16} />Кітап QR парақтары (А4)</Link>
      </div>
      <div className="card overflow-x-auto">
        <div className="flex flex-wrap gap-2 mb-3"><input className="input !w-64" placeholder="Іздеу…" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn-ghost" disabled={!sel.length} onClick={() => labels(list.filter((c) => sel.includes(c.id)))}><Printer size={16} />Таңдалғандардың жапсырмасы ({sel.length})</button>
          <button className="btn-ghost" onClick={() => exportXlsx('danalar', { 'Даналар': list.map((c) => ({ 'Инв. №': c.inventory_no, 'Кітап': booksById.get(c.book_id)?.title, 'Күйі': c.status })) })}><Download size={16} />Excel</button></div>
        <table className="table"><thead><tr><th><input type="checkbox" onChange={(e) => setSel(e.target.checked ? list.map((c) => c.id) : [])} /></th><th>Инв. №</th><th>Кітап</th><th>Күйі</th></tr></thead>
          <tbody>{list.slice(0, 500).map((c) => <tr key={c.id}><td><input type="checkbox" checked={sel.includes(c.id)} onChange={() => setSel(sel.includes(c.id) ? sel.filter((x) => x !== c.id) : [...sel, c.id])} /></td>
            <td className="font-mono">{c.inventory_no}{c.is_demo && <span className="chip ml-1 !text-[10px]">демо</span>}</td><td>{booksById.get(c.book_id)?.title}</td>
            <td><select className="input !py-1 !w-auto text-xs" value={c.status} disabled={c.status === 'loaned'} onChange={(e) => run(async () => { await db.update('book_copies', { id: c.id }, { status: e.target.value }); reload() }, 'Күйі өзгертілді')}>
              <option value="available">Бос</option><option value="loaned" disabled>Берілген</option><option value="reserved">Бронда</option><option value="lost">Жоғалған</option><option value="written_off">Есептен шығарылған</option></select></td></tr>)}</tbody></table>
        {!list.length && <p className="text-center text-slate-500 py-6">Дана тіркелмеген. Жоғарыдан қосыңыз.</p>}
      </div>
    </div>
  )
}

function Reservations() {
  const { booksById } = useApp()
  const [students] = useStudents()
  const [res, reload] = useLoad(() => db.list<Reservation>('reservations', { eq: { status: 'active' }, order: ['created_at', true] }), [])
  const { run } = useAction()
  if (!res?.length) return <Empty text="Белсенді бронь жоқ." emoji="🔖" />
  return (
    <div className="card overflow-x-auto"><table className="table"><thead><tr><th>Оқушы</th><th>Кітап</th><th>Брондалған</th><th></th></tr></thead>
      <tbody>{res.map((r) => <tr key={r.id}><td>{students?.find((s) => s.id === r.user_id)?.full_name}</td><td>{booksById.get(r.book_id)?.title}</td><td>{fmtDateTime(r.created_at)}</td>
        <td><button className="btn-ghost !py-1 text-xs" onClick={() => run(async () => { await rpc('cancel_reservation', { rid: r.id }); reload() }, 'Бронь жабылды')}>Жабу</button></td></tr>)}</tbody></table>
      <p className="text-xs text-slate-500 mt-3">Кітапты «Беру / қабылдау» бөлімінен бергенде бронь автоматты түрде орындалады.</p></div>
  )
}

function Readers() {
  const [students, reload] = useStudents()
  return <div className="space-y-5"><RegisterUsers roles={['student']} onDone={reload} /><UsersTable users={students ?? []} onChange={reload} /></div>
}

function QuizzesAdmin() {
  const { booksById } = useApp()
  const [qs, reload] = useLoad(() => db.list<Quiz>('quizzes', { order: ['title', true] }), [])
  const { run } = useAction()
  return (
    <div className="space-y-5">
      <div className="card"><h3 className="font-bold text-lg mb-3">➕ Жаңа тест</h3><QuizBuilder onSaved={reload} /></div>
      <div className="card overflow-x-auto"><table className="table"><thead><tr><th>Тест</th><th>Кітап</th><th>Сұрақ</th><th></th></tr></thead>
        <tbody>{(qs ?? []).map((q) => <tr key={q.id}><td className="font-semibold">{q.title}</td><td>{q.book_id ? booksById.get(q.book_id)?.title : '—'}</td><td>{q.questions.length}</td>
          <td className="whitespace-nowrap"><Link to={`/quiz/${q.id}`} className="btn-ghost !py-1 text-xs">Ашу</Link><button className="btn-ghost !py-1 text-xs" onClick={() => confirm('Тестті жою керек пе?') && run(async () => { await db.remove('quizzes', { id: q.id }); reload() }, 'Жойылды')}>Жою</button></td></tr>)}</tbody></table></div>
    </div>
  )
}

function NewsAdmin() {
  const { profile } = useApp()
  const [news, reload] = useLoad(() => db.list<News>('news', { order: ['published_at', false] }), [])
  const [n, setN] = useState({ title: '', body: '', image_url: null as string | null })
  const { busy, run } = useAction()
  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <form className="card self-start" onSubmit={(e) => { e.preventDefault(); run(async () => { await db.insert('news', { ...n, author_id: profile!.id, published_at: new Date().toISOString() }); setN({ title: '', body: '', image_url: null }); reload() }, 'Жаңалық жарияланды') }}>
        <h3 className="font-bold text-lg mb-3">📰 Жаңалық жариялау</h3>
        <Field label="Тақырыбы"><input className="input" required value={n.title} onChange={(e) => setN({ ...n, title: e.target.value })} /></Field>
        <Field label="Мәтіні"><textarea className="input min-h-[140px]" required value={n.body} onChange={(e) => setN({ ...n, body: e.target.value })} /></Field>
        <label className="btn-ghost cursor-pointer mb-3"><Upload size={16} />{n.image_url ? 'Сурет жүктелді ✓' : 'Сурет (міндетті емес)'}<input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) run(async () => setN({ ...n, image_url: await uploadFile('media', f) })) }} /></label>
        <button className="btn-primary w-full" disabled={busy}>Жариялау</button>
      </form>
      <div className="space-y-2">{(news ?? []).map((x) => <div key={x.id} className="card !p-4 flex justify-between gap-3"><div><div className="text-xs text-slate-500">{fmtDate(x.published_at)}</div><b>{x.title}</b></div>
        <button className="btn-ghost !py-1 text-xs self-start" onClick={() => run(async () => { await db.remove('news', { id: x.id }); reload() }, 'Жойылды')}>Жою</button></div>)}</div>
    </div>
  )
}

function EventsAdmin() {
  const [ev, reload] = useLoad(() => db.list<EventRow>('events', { order: ['starts_at', false] }), [])
  const [e, setE] = useState({ title: '', description: '', place: 'Кітапхана', kind: 'event', starts_at: '', ends_at: '' })
  const { busy, run } = useAction()
  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <form className="card self-start" onSubmit={(x) => { x.preventDefault(); run(async () => { await db.insert('events', { ...e, starts_at: new Date(e.starts_at).toISOString(), ends_at: e.ends_at ? new Date(e.ends_at).toISOString() : null }); setE({ ...e, title: '', description: '' }); reload() }, 'Сақталды') }}>
        <h3 className="font-bold text-lg mb-3">📅 Іс-шара немесе байқау</h3>
        <Field label="Түрі"><select className="input" value={e.kind} onChange={(x) => setE({ ...e, kind: x.target.value })}><option value="event">Іс-шара</option><option value="contest">Байқау</option></select></Field>
        <Field label="Атауы"><input className="input" required value={e.title} onChange={(x) => setE({ ...e, title: x.target.value })} /></Field>
        <Field label="Сипаттамасы (шарттары)"><textarea className="input" value={e.description} onChange={(x) => setE({ ...e, description: x.target.value })} /></Field>
        <Field label="Орны"><input className="input" value={e.place} onChange={(x) => setE({ ...e, place: x.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-2"><Field label="Басталуы"><input type="datetime-local" className="input" required value={e.starts_at} onChange={(x) => setE({ ...e, starts_at: x.target.value })} /></Field>
          <Field label="Аяқталуы"><input type="datetime-local" className="input" value={e.ends_at} onChange={(x) => setE({ ...e, ends_at: x.target.value })} /></Field></div>
        <button className="btn-primary w-full" disabled={busy}>Қосу</button>
      </form>
      <div className="space-y-2">{(ev ?? []).map((x) => <div key={x.id} className="card !p-4 flex justify-between gap-3"><div><span className="chip">{x.kind === 'contest' ? '🏅 Байқау' : '📅 Іс-шара'}</span><div className="font-bold mt-1">{x.title}</div><div className="text-xs text-slate-500">{fmtDateTime(x.starts_at)} · {x.place}</div></div>
        <button className="btn-ghost !py-1 text-xs self-start" onClick={() => run(async () => { await db.remove('events', { id: x.id }); reload() }, 'Жойылды')}>Жою</button></div>)}</div>
    </div>
  )
}

function CertsAdmin() {
  const { profile, school } = useApp()
  const [students] = useStudents()
  const [certs, reload] = useLoad(() => db.list<Certificate>('certificates', { order: ['issued_at', false] }), [])
  const [c, setC] = useState({ user_id: '', title: 'Кітап оқу белсенділігі үшін' })
  const { busy, run } = useAction()
  const name = (id: string) => students?.find((s) => s.id === id)?.full_name ?? ''
  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <form className="card self-start" onSubmit={(e) => { e.preventDefault(); run(async () => { const [x] = await db.insert<Certificate>('certificates', { ...c, kind: 'manual', issued_by: profile!.id, code: Math.random().toString(36).slice(2, 12).toUpperCase(), issued_at: new Date().toISOString() }); reload(); await printCertificate(x, name(c.user_id), school.name) }, 'Сертификат жасалды') }}>
        <h3 className="font-bold text-lg mb-3">📜 Сертификат жасау</h3>
        <Field label="Оқушы"><select className="input" required value={c.user_id} onChange={(e) => setC({ ...c, user_id: e.target.value })}><option value="">—</option>{(students ?? []).map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select></Field>
        <Field label="Мәтіні"><input className="input" required value={c.title} onChange={(e) => setC({ ...c, title: e.target.value })} /></Field>
        <button className="btn-gold w-full" disabled={busy}>Жасау және басып шығару</button>
        <p className="text-xs text-slate-500 mt-2">«12 ай — 12 кітап» сертификаты жүйеде автоматты беріледі.</p>
      </form>
      <div className="card overflow-x-auto"><table className="table"><thead><tr><th>Оқушы</th><th>Мәтіні</th><th>Күні</th><th></th></tr></thead>
        <tbody>{(certs ?? []).map((x) => <tr key={x.id}><td>{name(x.user_id)}</td><td className="text-xs">{x.title}</td><td>{fmtDate(x.issued_at)}</td><td><button className="btn-ghost !py-1 text-xs" onClick={() => printCertificate(x, name(x.user_id), school.name)}>PDF</button></td></tr>)}</tbody></table></div>
    </div>
  )
}

function ReviewsAdmin() {
  const { booksById } = useApp()
  const [rv, reload] = useLoad(() => db.list<Review>('reviews', { eq: { status: 'pending' }, order: ['created_at', true] }), [])
  const { run } = useAction()
  if (!rv?.length) return <Empty text="Модерацияны күтіп тұрған пікір жоқ." emoji="💬" />
  return <div className="space-y-3">{rv.map((r) => (
    <div key={r.id} className="card !p-4"><div className="text-sm text-slate-500">{booksById.get(r.book_id)?.title} · {'★'.repeat(r.rating)} · {fmtDateTime(r.created_at)}</div><p className="my-2">{r.body}</p>
      <div className="flex gap-2"><button className="btn-emerald !py-1.5 text-sm" onClick={() => run(async () => { await rpc('moderate_review', { rid: r.id, approve: true }); reload() }, 'Жарияланды (+30 XP)')}>Жариялау</button>
        <button className="btn-ghost !py-1.5 text-sm" onClick={() => run(async () => { await rpc('moderate_review', { rid: r.id, approve: false }); reload() }, 'Қабылданбады')}>Қабылдамау</button></div></div>
  ))}</div>
}

function MysteryAdmin() {
  const { books, booksById } = useApp()
  const [list, reload] = useLoad(() => db.list<Mystery>('mystery_books'), [])
  const [m, setM] = useState({ book_id: books[0]?.id ?? '', h1: '', h2: '', h3: '' })
  const { busy, run } = useAction()
  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <form className="card self-start" onSubmit={(e) => { e.preventDefault(); run(async () => { await db.insert('mystery_books', { book_id: m.book_id, hints: [m.h1, m.h2, m.h3], active: true }); setM({ ...m, h1: '', h2: '', h3: '' }); reload() }, 'Құпия кітап қосылды') }}>
        <h3 className="font-bold text-lg mb-3">🎁 Құпия кітап қосу</h3>
        <Field label="Кітап"><select className="input" value={m.book_id} onChange={(e) => setM({ ...m, book_id: e.target.value })}>{books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</select></Field>
        {(['h1', 'h2', 'h3'] as const).map((k, i) => <Field key={k} label={`${i + 1}-сипаттама (атауын жазбаңыз)`}><input className="input" required value={m[k]} onChange={(e) => setM({ ...m, [k]: e.target.value })} placeholder="🦊 Ақылды түлкі" /></Field>)}
        <button className="btn-primary w-full" disabled={busy}>Қосу</button>
      </form>
      <div className="space-y-2">{(list ?? []).map((x) => <div key={x.id} className={`card !p-4 ${x.active ? '' : 'opacity-50'}`}><b>{booksById.get(x.book_id)?.title}</b><div className="text-sm text-slate-500">{x.hints.join(' · ')}</div>
        <div className="flex gap-2 mt-2"><button className="btn-ghost !py-1 text-xs" onClick={() => run(async () => { await db.update('mystery_books', { id: x.id }, { active: !x.active }); reload() })}>{x.active ? 'Жасыру' : 'Көрсету'}</button>
          <button className="btn-ghost !py-1 text-xs" onClick={() => run(async () => { await db.remove('mystery_books', { id: x.id }); reload() }, 'Жойылды')}>Жою</button></div></div>)}</div>
    </div>
  )
}

// ───────── Есептер ─────────
function Reports() {
  const { booksById, books, classes } = useApp()
  const { start, label } = useReportPeriods()
  const [period, setPeriod] = useState('month')
  const [d] = useLoad(async () => {
    const [loans, reads, profiles, copies, res, xp] = await Promise.all([db.list<Loan>('loans'), db.list<any>('readings'), db.list<Profile>('profiles', { eq: { role: 'student' } }), db.list<Copy>('book_copies'), db.list<Reservation>('reservations'), db.list<any>('xp_events')])
    return { loans, reads, profiles, copies, res, xp }
  }, [])
  const s = useMemo(() => {
    if (!d) return null
    const from = start(period).getTime(); const inP = (x?: string | null) => !!x && new Date(x).getTime() >= from
    const real = (arr: any[]) => arr.filter((x) => !x.is_demo)
    const issued = real(d.loans).filter((l) => inP(l.issued_at)); const returned = real(d.loans).filter((l) => inP(l.returned_at))
    const reads = real(d.reads).filter((r) => inP(r.created_at))
    const top = Object.entries(reads.reduce<Record<string, number>>((a, r) => ((a[r.book_id] = (a[r.book_id] ?? 0) + 1), a), {})).sort((a, b) => b[1] - a[1]).slice(0, 10)
    const activeIds = new Set([...reads.map((r) => r.user_id), ...issued.map((l) => l.user_id)])
    const byClass = classes.filter((c) => !c.is_demo).map((c) => { const ids = d.profiles.filter((p) => p.class_id === c.id).map((p) => p.id); return { c: `${c.grade}${c.letter}`, n: ids.length, reads: reads.filter((r) => ids.includes(r.user_id)).length, loans: issued.filter((l) => ids.includes(l.user_id)).length } })
    return {
      summary: [['Кітап қоры (атау)', books.filter((b) => !b.archived).length], ['Даналар саны', real(d.copies).length], ['Тіркелген оқушылар', real(d.profiles).length],
        ['Берілген кітаптар', issued.length], ['Қайтарылған кітаптар', returned.length], ['Мерзімі өткен (қазір)', real(d.loans).filter((l) => !l.returned_at && new Date(l.due_at) < new Date()).length],
        ['Расталған оқу', reads.length], ['Белсенді оқырмандар', activeIds.size], ['Жаңа брондар', d.res.filter((r) => inP(r.created_at)).length],
        ['Жаңа оқырмандар', real(d.profiles).filter((p) => inP(p.created_at)).length]] as [string, number][],
      top: top.map(([id, n]) => [booksById.get(id)?.title ?? '', n]) as [string, number][], byClass,
    }
  }, [d, period, books, classes, booksById]) // eslint-disable-line
  if (!s) return <Empty text="Жүктелуде…" />
  const title = `KITAP 52 — ${label[period]} есеп`
  const sub = `${start(period).toLocaleDateString('kk-KZ')} — ${new Date().toLocaleDateString('kk-KZ')}`
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2 items-center">
        {Object.entries(label).map(([k, l]) => <button key={k} className={`btn ${period === k ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setPeriod(k)}>{l}</button>)}
        <div className="flex-1" />
        <button className="btn-ghost" onClick={() => exportXlsx(`esep-${period}`, { 'Қорытынды': s.summary.map(([k, v]) => ({ 'Көрсеткіш': k, 'Мәні': v })), 'Үздік кітаптар': s.top.map(([k, v]) => ({ 'Кітап': k, 'Оқылды': v })), 'Сыныптар': s.byClass.map((x) => ({ 'Сынып': x.c, 'Оқушы': x.n, 'Оқу': x.reads, 'Берілген': x.loans })) })}><Download size={16} />Excel</button>
        <button className="btn-ghost" onClick={() => printHtml(title, reportHtml(title, sub, ['Көрсеткіш', 'Мәні'], s.summary) + '<br>' + reportHtml('Ең көп оқылған кітаптар', '', ['Кітап', 'Оқылды'], s.top) + '<br>' + reportHtml('Сыныптар бойынша', '', ['Сынып', 'Оқушы', 'Расталған оқу', 'Берілген кітап'], s.byClass.map((x) => [x.c, x.n, x.reads, x.loans])))}><Printer size={16} />PDF</button>
      </div>
      <div className="text-sm text-slate-500">{sub} · демо деректер есептелмейді</div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">{s.summary.map(([k, v]) => <div key={k} className="card !p-4"><div className="text-2xl font-extrabold">{v}</div><div className="text-xs text-slate-500">{k}</div></div>)}</div>
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card"><h3 className="font-bold mb-2">🏆 Ең көп оқылған кітаптар</h3>{s.top.length ? s.top.map(([t, n], i) => <div key={t} className="flex justify-between py-1 border-b border-slate-200/50 dark:border-white/10"><span>{i + 1}. {t}</span><b>{n}</b></div>) : <p className="text-sm text-slate-500">Дерек жоқ.</p>}</div>
        <div className="card overflow-x-auto"><h3 className="font-bold mb-2">🏫 Сыныптар</h3><table className="table"><thead><tr><th>Сынып</th><th>Оқушы</th><th>Оқу</th><th>Берілген</th></tr></thead><tbody>{s.byClass.map((x) => <tr key={x.c}><td>{x.c}</td><td>{x.n}</td><td>{x.reads}</td><td>{x.loans}</td></tr>)}</tbody></table></div>
      </div>
    </div>
  )
}
