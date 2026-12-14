// Оқушының өзі тіркелуі. Мектептің тіркеу коды міндетті, сынып тек бар сыныптардан таңдалады.
// Іске қосу: supabase functions deploy self-register --no-verify-jwt
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const DOMAIN = Deno.env.get('LOGIN_DOMAIN') ?? 'kitap52.school'
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  try {
    const body = await req.json()
    const { data: reg } = await admin.from('settings').select('value').eq('key', 'registration').maybeSingle()
    if (!reg?.value?.enabled) return json({ error: 'Өзі тіркелу қазір өшірулі. Кітапханашыға хабарласыңыз.' }, 403)

    // Тіркелу бетіне сыныптар тізімі (тек атауы)
    if (body.action === 'classes') {
      const { data } = await admin.from('classes').select('id, grade, letter, academic_year').eq('is_demo', false).order('grade').order('letter')
      const ok = (data ?? []).filter((c) => !String(c.academic_year).includes('түлек'))
      return json({ classes: ok.map((c) => ({ id: c.id, name: `${c.grade} «${c.letter}»` })) })
    }

    if (body.action !== 'register') return json({ error: 'Белгісіз әрекет' }, 400)
    const code = String(body.code ?? '').trim().toUpperCase()
    const { data: sec } = await admin.from('app_secrets').select('value').eq('key', 'registration_code').maybeSingle()
    if (!sec?.value || code !== String(sec.value).toUpperCase()) return json({ error: 'Тіркеу коды қате. Кодты сынып жетекшіңнен немесе кітапханашыдан сұра.' }, 403)

    const login = String(body.login ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    const fullName = String(body.full_name ?? '').trim().replace(/\s+/g, ' ')
    if (!/^[a-z0-9._-]{3,32}$/.test(login)) return json({ error: 'Логин 3–32 таңба: тек латын әріптері, сандар, . _ -' }, 400)
    if (password.length < 6) return json({ error: 'Құпиясөз кемінде 6 таңба болсын' }, 400)
    if (fullName.length < 3 || fullName.length > 80 || fullName.split(' ').length < 2) return json({ error: 'Тегің мен атыңды толық жаз (мысалы: Сейітова Аружан)' }, 400)

    const { data: cls } = await admin.from('classes').select('id').eq('id', body.class_id).maybeSingle()
    if (!cls) return json({ error: 'Сыныпты тізімнен таңда' }, 400)

    const { data: exists } = await admin.from('profiles').select('id').eq('login', login).maybeSingle()
    if (exists) return json({ error: 'Бұл логин бос емес, басқасын таңда' }, 409)

    const { data, error } = await admin.auth.admin.createUser({ email: `${login}@${DOMAIN}`, password, email_confirm: true })
    if (error || !data.user) return json({ error: error?.message?.includes('already') ? 'Бұл логин бос емес, басқасын таңда' : (error?.message ?? 'Тіркеу мүмкін болмады') }, 400)

    const { error: pe } = await admin.from('profiles').insert({
      id: data.user.id, login, full_name: fullName, role: 'student', class_id: cls.id,
      reader_card_no: 'K52-' + String(Date.now()).slice(-6) + Math.floor(Math.random() * 10),
      public_consent: false, // аты жария көрінуі үшін ата-ана келісімін кейін әкімші белгілейді
    })
    if (pe) { await admin.auth.admin.deleteUser(data.user.id); return json({ error: pe.message }, 400) }
    await admin.from('audit_log').insert({ user_id: data.user.id, action: 'self_register', details: { login, class_id: cls.id } })
    return json({ ok: true, login })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 400)
  }
})
