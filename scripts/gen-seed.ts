// Бастапқы материалдардан SQL жасау: node --experimental-strip-types scripts/gen-seed.ts
import { writeFileSync } from 'node:fs'
import { BOOKS, QUIZZES, GAME_TASKS, MONTHLY, MYSTERY, AWARDS, QUOTES } from '../src/data/seed.ts'

const s = (v: unknown) => v === null || v === undefined ? 'null' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`
const j = (v: unknown) => `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`
const bookId = (t: string, a: string) => `(select id from books where title=${s(t)} and author=${s(a)} limit 1)`
let out = `-- KITAP 52 — бастапқы материалдар (автоматты жасалған: scripts/gen-seed.ts)\n-- 002-ден кейін орындаңыз.\n\n`
out += `insert into books(title, author, category, year, age_min, age_max, language, summary) values\n` +
  BOOKS.map(b => `(${[b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]].map(s).join(', ')})`).join(',\n') + `;\n\n`
for (const q of QUIZZES)
  out += `insert into quizzes(title, book_id, world, level, questions) values (${s(q.title)}, ${bookId(q.book, q.author)}, ${s(q.world)}, ${q.level}, ${j(q.questions)});\n`
out += `\ninsert into game_tasks(kind, prompt, options, answer, hint) values\n` +
  GAME_TASKS.map(g => `(${s(g.kind)}, ${s(g.prompt)}, ${j(g.options)}, ${g.answer}, ${s(g.hint)})`).join(',\n') + `;\n\n`
for (const m of MONTHLY)
  out += `insert into monthly_books(year, month, book_id, plan, tasks, author_info, quiz_id) values (extract(year from now())::int, ${m.month}, ${bookId(m.book, m.author)}, ${s(m.plan)}, ${s(m.tasks)}, ${s(m.authorInfo)}, (select id from quizzes where book_id = ${bookId(m.book, m.author)} limit 1)) on conflict do nothing;\n`
out += `\n`
for (const m of MYSTERY)
  out += `insert into mystery_books(book_id, hints) values (${bookId(m.book, m.author)}, array[${m.hints.map(s).join(', ')}]);\n`
out += `\ninsert into awards(code, title, description, icon, rule) values\n` +
  AWARDS.map(a => `(${s(a.code)}, ${s(a.title)}, ${s(a.description)}, ${s(a.icon)}, ${j(a.rule)})`).join(',\n') + `\non conflict (code) do nothing;\n\n`
out += `insert into quotes(body, author) values\n` + QUOTES.map(q => `(${s(q[0])}, ${s(q[1])})`).join(',\n') + `;\n`
writeFileSync('supabase/migrations/003_seed.sql', out)
console.log('OK', BOOKS.length, 'кітап,', QUIZZES.length, 'викторина,', GAME_TASKS.length, 'тапсырма,', QUOTES.length, 'дәйексөз,', AWARDS.length, 'марапат')
