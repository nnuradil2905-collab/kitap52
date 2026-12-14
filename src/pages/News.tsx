import { CalendarDays, MapPin } from 'lucide-react'
import { Empty, PageHeader, useFileUrl } from '../components/ui'
import { db } from '../lib/api'
import { useLoad } from '../lib/store'
import type { EventRow, News } from '../lib/types'
import { fmtDate, fmtDateTime } from '../lib/util'

function NewsCard({ n }: { n: News }) {
  const img = useFileUrl(n.image_url)
  return (
    <article className="card">
      {img && <img src={img} alt="" className="w-full h-52 object-cover rounded-2xl mb-3" />}
      <div className="text-xs text-slate-500">{fmtDate(n.published_at)}</div>
      <h2 className="font-display text-xl font-bold mt-1">{n.title}</h2>
      <p className="mt-2 whitespace-pre-wrap text-slate-700 dark:text-slate-300">{n.body}</p>
    </article>
  )
}

export default function NewsPage() {
  const [news] = useLoad(() => db.list<News>('news', { order: ['published_at', false] }), [])
  const [events] = useLoad(() => db.list<EventRow>('events', { order: ['starts_at', true] }), [])
  const upcoming = (events ?? []).filter((e) => new Date(e.ends_at ?? e.starts_at).getTime() >= Date.now() - 864e5)
  return (
    <div>
      <PageHeader emoji="📰" title="Жаңалықтар және іс-шаралар" subtitle="Кітапхана жаңалықтары, байқаулар және алдағы іс-шаралар күнтізбесі." />
      <div className="grid lg:grid-cols-[1fr_340px] gap-5">
        <div className="space-y-4">{news?.length ? news.map((n) => <NewsCard key={n.id} n={n} />) : <Empty text="Жаңалық әлі жоқ." />}</div>
        <aside className="space-y-3">
          <h2 className="font-display text-xl font-bold">📅 Алдағы іс-шаралар</h2>
          {upcoming.length ? upcoming.map((e) => (
            <div key={e.id} className={`card !p-4 ${e.kind === 'contest' ? 'border-l-4 !border-l-gold-400' : ''}`}>
              {e.kind === 'contest' && <span className="chip !bg-gold-400/20 mb-1">🏅 Байқау</span>}
              <div className="font-bold">{e.title}</div>
              <div className="text-xs text-slate-500 flex items-center gap-1 mt-1"><CalendarDays size={12} />{fmtDateTime(e.starts_at)}{e.ends_at ? ` — ${fmtDate(e.ends_at)}` : ''}</div>
              {e.place && <div className="text-xs text-slate-500 flex items-center gap-1"><MapPin size={12} />{e.place}</div>}
              {e.description && <p className="text-sm mt-1">{e.description}</p>}
            </div>
          )) : <p className="text-slate-500 text-sm">Алдағы іс-шара жоқ.</p>}
        </aside>
      </div>
    </div>
  )
}
