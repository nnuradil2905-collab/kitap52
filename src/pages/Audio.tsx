import { Headphones, Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BookCover, Empty, PageHeader, useFileUrl } from '../components/ui'
import { useApp } from '../lib/store'

export default function Audio() {
  const { books } = useApp()
  const [sp, setSp] = useSearchParams()
  const list = books.filter((b) => b.audio_url && !b.archived)
  const cur = list.find((b) => b.id === sp.get('b')) ?? list[0]
  const url = useFileUrl(cur?.audio_url)
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [t, setT] = useState(0)
  const [d, setD] = useState(0)
  const [rate, setRate] = useState(1)
  useEffect(() => {
    const a = audio.current; if (!a || !cur) return
    const saved = +(localStorage.getItem('k52-audio-' + cur.id) ?? 0); a.currentTime = saved
  }, [url, cur])
  useEffect(() => { if (audio.current) audio.current.playbackRate = rate }, [rate])
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

  return (
    <div>
      <PageHeader emoji="🎧" title="Аудиокітаптар" subtitle="Тыңда да, елесте. Тыңдаған орның сақталады — келесі жолы сол жерден жалғастырасың." />
      {!list.length ? <Empty emoji="🎧" text="Аудиокітаптар әлі жүктелмеген. Кітапханашы кабинетінде кітапты өңдеп, аудиофайл жүктей алады (тек пайдалануға рұқсаты бар жазбалар)." /> : (
        <div className="grid lg:grid-cols-[380px_1fr] gap-5">
          <div className="card bg-gradient-to-br from-cyan-500/20 to-indigo-500/20 text-center sticky top-20 self-start">
            {cur && <BookCover book={cur} className="w-44 mx-auto" />}
            <h2 className="font-display text-xl font-bold mt-3">{cur?.title}</h2><div className="text-slate-500 text-sm">{cur?.author}</div>
            {url && <audio ref={audio} src={url} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
              onLoadedMetadata={(e) => setD(e.currentTarget.duration)} onTimeUpdate={(e) => { setT(e.currentTarget.currentTime); localStorage.setItem('k52-audio-' + cur!.id, String(e.currentTarget.currentTime)) }} />}
            <input type="range" className="w-full mt-4 accent-sky2-500" min={0} max={d || 1} step={1} value={t} onChange={(e) => { if (audio.current) audio.current.currentTime = +e.target.value }} />
            <div className="flex justify-between text-xs text-slate-500"><span>{fmt(t)}</span><span>{fmt(d)}</span></div>
            <div className="flex justify-center items-center gap-3 mt-2">
              <button className="btn-ghost !p-3 !rounded-full" onClick={() => audio.current && (audio.current.currentTime -= 15)} aria-label="15 с артқа"><SkipBack size={18} /></button>
              <button className="btn-primary !p-5 !rounded-full" onClick={() => (playing ? audio.current?.pause() : audio.current?.play())} aria-label="Ойнату">{playing ? <Pause /> : <Play />}</button>
              <button className="btn-ghost !p-3 !rounded-full" onClick={() => audio.current && (audio.current.currentTime += 15)} aria-label="15 с алға"><SkipForward size={18} /></button>
            </div>
            <div className="flex justify-center gap-1 mt-3">{[0.75, 1, 1.25, 1.5].map((r) => <button key={r} className={`chip ${rate === r ? '!bg-navy-800 !text-white' : ''}`} onClick={() => setRate(r)}>{r}×</button>)}</div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 self-start">
            {list.map((b) => (
              <button key={b.id} onClick={() => setSp({ b: b.id })} className={`card flex gap-3 text-left !p-3 ${b.id === cur?.id ? 'ring-2 ring-sky2-400' : ''}`}>
                <BookCover book={b} className="w-14 shrink-0" tilt={false} />
                <div><div className="font-bold leading-tight">{b.title}</div><div className="text-xs text-slate-500">{b.author}</div><Headphones size={14} className="mt-1 text-sky2-500" /></div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
