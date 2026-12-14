import QRCode from 'qrcode'
import * as XLSX from 'xlsx'
import { LEVELS, TREE_STAGES } from '../data/seed'

export const fmtDate = (s?: string | null) => (s ? new Date(s).toLocaleDateString('kk-KZ', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—')
export const fmtDateTime = (s?: string | null) => (s ? new Date(s).toLocaleString('kk-KZ', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—')
export const MONTHS = ['Қаңтар', 'Ақпан', 'Наурыз', 'Сәуір', 'Мамыр', 'Маусым', 'Шілде', 'Тамыз', 'Қыркүйек', 'Қазан', 'Қараша', 'Желтоқсан']

export function levelOf(xp: number) {
  let i = 0
  for (let k = 0; k < LEVELS.length; k++) if (xp >= LEVELS[k].min) i = k
  const next = LEVELS[i + 1]
  return { index: i, name: LEVELS[i].name, next: next?.name, toNext: next ? next.min - xp : 0, pct: next ? Math.round(((xp - LEVELS[i].min) / (next.min - LEVELS[i].min)) * 100) : 100 }
}
export function treeStage(books: number) {
  let i = 0
  for (let k = 0; k < TREE_STAGES.length; k++) if (books >= TREE_STAGES[k].min) i = k
  return { index: i, name: TREE_STAGES[i].name, next: TREE_STAGES[i + 1] }
}

/** Оқушыға арналған толық URL (HashRouter) */
export const appUrl = (path: string) => `${location.origin}${location.pathname}#${path}`
export const qrDataUrl = (text: string, size = 256) => QRCode.toDataURL(text, { width: size, margin: 1, color: { dark: '#071533', light: '#ffffff' } })

export function downloadText(name: string, text: string, type = 'application/json') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click()
}
export function exportXlsx(name: string, sheets: Record<string, Record<string, unknown>[]>) {
  const wb = XLSX.utils.book_new()
  for (const [n, rows] of Object.entries(sheets)) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{ '': 'Дерек жоқ' }]), n.slice(0, 31))
  XLSX.writeFile(wb, name.endsWith('.xlsx') ? name : name + '.xlsx')
}
export async function readXlsx(file: File): Promise<Record<string, any>[]> {
  const wb = XLSX.read(await file.arrayBuffer())
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' })
}
export function templateXlsx(name: string, headers: string[], example: (string | number)[]) {
  const ws = XLSX.utils.aoa_to_sheet([headers, example]); const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Үлгі'); XLSX.writeFile(wb, name)
}

/** HTML-ді жаңа терезеде ашып, басып шығару (PDF ретінде сақтауға болады — қазақ әріптері дұрыс шығады) */
export function printHtml(title: string, body: string) {
  const w = window.open('', '_blank'); if (!w) { alert('Қалқымалы терезеге рұқсат беріңіз'); return }
  w.document.write(`<!doctype html><html lang="kk"><head><meta charset="utf-8"><title>${title}</title>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;800&family=PT+Serif:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet">
  <style>body{font-family:Montserrat,Arial,sans-serif;color:#071533;margin:24px} h1,h2{margin:.2em 0} table{border-collapse:collapse;width:100%;font-size:12px}
  th,td{border:1px solid #cbd5e1;padding:6px;text-align:left} th{background:#eef4ff} .muted{color:#64748b} @page{size:A4;margin:12mm}</style></head>
  <body>${body}<script>setTimeout(()=>print(),700)</script></body></html>`)
  w.document.close()
}
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

export function reportHtml(title: string, subtitle: string, cols: string[], rows: (string | number)[][]) {
  return `<h1>${esc(title)}</h1><p class="muted">${esc(subtitle)} · ${new Date().toLocaleString('kk-KZ')}</p>
  <table><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
}

/** Мұқабасы жоқ кітапқа әдемі градиент түсі */
export function coverColors(seed: string) {
  let h = 0; for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const pal = [['#0b1f4d', '#1a4396'], ['#065f46', '#10b981'], ['#7c2d12', '#e0a91b'], ['#312e81', '#6366f1'], ['#0e7490', '#4cc9f0'], ['#831843', '#f472b6'], ['#1e293b', '#475569'], ['#14532d', '#84cc16']]
  return pal[h % pal.length]
}

export function speak(text: string) {
  if (!('speechSynthesis' in window)) return false
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  const voices = speechSynthesis.getVoices()
  const v = voices.find((v) => v.lang.startsWith('kk')) ?? voices.find((v) => v.lang.startsWith('tr')) ?? voices.find((v) => v.lang.startsWith('ru'))
  if (v) { u.voice = v; u.lang = v.lang } else u.lang = 'kk-KZ'
  u.rate = 0.95
  speechSynthesis.speak(u)
  return true
}
