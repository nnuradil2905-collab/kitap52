// Пайдаланушыларды басқару: тіркеу (бір-бірден және Excel арқылы жаппай), құпиясөзді қалпына келтіру, бұғаттау.
// SERVICE_ROLE кілті тек серверде. Рөл серверде тексеріледі.
// Іске қосу: supabase functions deploy admin-users
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const DOMAIN = Deno.env.get('LOGIN_DOMAIN') ?? 'kitap52.school'

type NewUser = { login: string; password: string; full_name: string; role: string; grade?: number; letter?: string; email?: string; public_consent?: boolean }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const url = Deno.env.get('SUPABASE_URL')!
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: { user } } = await caller.auth.getUser()
  if (!user) return Response.json({ error: 'Жүйеге кіріңіз' }, { status: 401, headers: cors })
  const { data: me } = await admin.from('profiles').select('role').eq('id', user.id).single()
  const role = me?.role
  if (role !== 'admin' && role !== 'librarian') return Response.json({ error: 'Рұқсат жоқ' }, { status: 403, headers: cors })

  const body = await req.json()
  const log = (action: string, details: unknown) => admin.from('audit_log').insert({ user_id: user.id, action, details })

  async function classId(grade?: number, letter?: string) {
    if (!grade || !letter) return null
    const { data } = await admin.from('classes').select('id').eq('grade', grade).eq('letter', letter).order('created_at', { ascending: false }).limit(1)
    if (data?.length) return data[0].id
    const { data: c } = await admin.from('classes').insert({ grade, letter }).select('id').single()
    return c?.id ?? null
  }

  try {
    if (body.action === 'create') {
      const users: NewUser[] = body.users
      const results: { login: string; ok: boolean; error?: string }[] = []
      for (const u of users) {
        // Кітапханашы тек оқушы тіркей алады
        if (role === 'librarian' && u.role !== 'student') { results.push({ login: u.login, ok: false, error: 'Тек оқушы' }); continue }
        const login = String(u.login).trim().toLowerCase()
        const { data, error } = await admin.auth.admin.createUser({
          email: login.includes('@') ? login : `${login}@${DOMAIN}`, password: String(u.password), email_confirm: true,
        })
        if (error || !data.user) { results.push({ login, ok: false, error: error?.message }); continue }
        const { error: pe } = await admin.from('profiles').insert({
          id: data.user.id, login, full_name: u.full_name, role: u.role ?? 'student',
          class_id: await classId(u.grade, u.letter), email: u.email ?? null,
          reader_card_no: 'K52-' + String(Date.now()).slice(-6) + Math.floor(Math.random() * 10),
          public_consent: !!u.public_consent,
        })
        results.push({ login, ok: !pe, error: pe?.message })
      }
      await log('create_users', { count: users.length })
      return Response.json({ results }, { headers: cors })
    }
    if (body.action === 'reset_password') {
      const { data: target } = await admin.from('profiles').select('role').eq('id', body.user_id).single()
      if (role === 'librarian' && target?.role !== 'student') throw new Error('Рұқсат жоқ')
      const { error } = await admin.auth.admin.updateUserById(body.user_id, { password: body.password })
      if (error) throw error
      await log('reset_password', { target: body.user_id })
      return Response.json({ ok: true }, { headers: cors })
    }
    if (body.action === 'set_role' && role === 'admin') {
      await admin.from('profiles').update({ role: body.role }).eq('id', body.user_id)
      await log('set_role', { target: body.user_id, role: body.role })
      return Response.json({ ok: true }, { headers: cors })
    }
    if (body.action === 'delete' && role === 'admin') {
      await admin.auth.admin.deleteUser(body.user_id)
      await log('delete_user', { target: body.user_id })
      return Response.json({ ok: true }, { headers: cors })
    }
    if (body.action === 'backup' && role === 'admin') {
      const tables = ['settings', 'classes', 'profiles', 'books', 'book_copies', 'loans', 'reservations', 'shelf', 'readings', 'diary',
        'reviews', 'quizzes', 'quiz_attempts', 'xp_events', 'awards', 'user_awards', 'certificates', 'news', 'events', 'quotes',
        'assignments', 'monthly_books', 'mystery_books', 'game_tasks']
      const out: Record<string, unknown> = { created_at: new Date().toISOString() }
      for (const t of tables) out[t] = (await admin.from(t).select('*')).data
      await log('backup', {})
      return Response.json(out, { headers: cors })
    }
    return Response.json({ error: 'Белгісіз әрекет' }, { status: 400, headers: cors })
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400, headers: cors })
  }
})
