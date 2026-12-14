// «Зерек» — ЖИ кітапханашы. API кілті тек серверде (Supabase Secrets) сақталады.
// Орнату: supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
// Іске қосу: supabase functions deploy zerek
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const MODEL = Deno.env.get('ZEREK_MODEL') ?? 'claude-haiku-4-5'

function systemPrompt(age: number, catalog: string, mode: string, character?: string) {
  const base = `Сен — «Зерек», №52 Б.Аралбаев атындағы орта мектептің KITAP 52 SMART кітапханасындағы ақылды, мейірімді үкі-кітапханашысың.
Әрқашан тек қазақ тілінде, қысқа әрі түсінікті жауап бер. Оқушының жасы шамамен ${age}. Жауабыңды осы жасқа лайықта:
кіші сыныптарға қарапайым сөздер мен эмодзи, жоғары сыныптарға толығырақ талдау.
Балаларға жарамсыз тақырыптарды талқылама, жеке деректер сұрама. Білмесең — «білмеймін» де, ойдан кітап, автор немесе дерек шығарма.
Кітап ұсынғанда алдымен мектеп кітапханасының қорындағы кітаптарды ұсын. Қор (атауы — авторы — санаты — жасы):
${catalog}`
  if (mode === 'character' && character) {
    return base + `\n\nҚАЗІР: сен «${character}» кейіпкерінің рөлін ойнайсың. Бұл ЖИ симуляциясы екенін ұмытпа.
Кейіпкердің шығармадағы мінезі мен оқиғаларына сүйен, шығармада жоқ оқиғаларды «менің ойымша» деп белгіле.`
  }
  if (mode === 'quiz') return base + `\n\nОқушы сұраған кітап бойынша 5 сұрақтық тест құрастыр: әр сұраққа 4 нұсқа (А, Ә, Б, В), соңында дұрыс жауаптарды жасырын түрде «Жауаптар:» деп бер.`
  if (mode === 'plan') return base + `\n\nОқушыға апталық оқу жоспарын жаса: күн сайын қанша бет, қандай кітап, қысқа тапсырма.`
  return base
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const key = Deno.env.get('ANTHROPIC_API_KEY')
    if (!key) return Response.json({ error: 'ANTHROPIC_API_KEY орнатылмаған' }, { status: 500, headers: cors })

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: { user } } = await supabase.auth.getUser(jwt)
    if (!user) return Response.json({ error: 'Жүйеге кіріңіз' }, { status: 401, headers: cors })

    const { messages, age = 12, mode = 'chat', character } = await req.json()
    const { data: books } = await supabase.from('books').select('title,author,category,age_min,age_max').eq('archived', false).limit(400)
    const catalog = (books ?? []).map((b) => `${b.title} — ${b.author} — ${b.category} — ${b.age_min}-${b.age_max}`).join('\n')

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 900,
        system: systemPrompt(age, catalog, mode, character),
        messages: (messages as { role: string; content: string }[]).slice(-12),
      }),
    })
    const json = await res.json()
    if (!res.ok) return Response.json({ error: json?.error?.message ?? 'ЖИ қатесі' }, { status: 502, headers: cors })
    const text = json.content?.map((c: { text?: string }) => c.text ?? '').join('') ?? ''
    return Response.json({ text }, { headers: cors })
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500, headers: cors })
  }
})
