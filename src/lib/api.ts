// Бірыңғай деректер интерфейсі: Supabase (өндірістік) немесе жергілікті режим.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import * as L from './local'
import type { Profile } from './types'

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const LOGIN_DOMAIN = (import.meta.env.VITE_LOGIN_DOMAIN as string | undefined) ?? 'kitap52.school'
export const MODE: 'supabase' | 'local' = URL_ && ANON ? 'supabase' : 'local'
export const sb: SupabaseClient | null = MODE === 'supabase' ? createClient(URL_!, ANON!, { auth: { persistSession: true } }) : null

type Row = Record<string, any>
export type ListOpts = L.ListOpts

function err(e: any): never { throw new Error(e?.message ?? String(e)) }

export const db = {
  async list<T = Row>(table: string, o: ListOpts = {}): Promise<T[]> {
    if (!sb) return L.list(table, o) as T[]
    let q: any = sb.from(table).select('*')
    if (o.eq) for (const [k, v] of Object.entries(o.eq)) q = v === null ? q.is(k, null) : q.eq(k, v)
    if (o.in) q = q.in(o.in[0], o.in[1])
    if (o.order) q = q.order(o.order[0], { ascending: o.order[1] })
    q = q.limit(o.limit ?? 5000)
    const { data, error } = await q
    if (error) err(error)
    return data as T[]
  },
  async insert<T = Row>(table: string, rows: Row | Row[]): Promise<T[]> {
    if (!sb) return L.insert(table, rows) as T[]
    const { data, error } = await sb.from(table).insert(rows).select()
    if (error) err(error)
    return data as T[]
  },
  async update(table: string, match: Row, patch: Row) {
    if (!sb) return void L.update(table, match, patch)
    const { error } = await sb.from(table).update(patch).match(match)
    if (error) err(error)
  },
  async upsert(table: string, row: Row, keys: string[]) {
    if (!sb) return void L.upsert(table, row, keys)
    const { error } = await sb.from(table).upsert(row, { onConflict: keys.join(',') })
    if (error) err(error)
  },
  async remove(table: string, match: Row) {
    if (!sb) return void L.remove(table, match)
    const { error } = await sb.from(table).delete().match(match)
    if (error) err(error)
  },
}

export async function rpc<T = any>(name: string, args: Row = {}): Promise<T> {
  if (!sb) {
    const f = L.rpcs[name]
    if (!f) throw new Error('Функция жоқ: ' + name)
    return f(args)
  }
  const { data, error } = await sb.rpc(name, args)
  if (error) err(error)
  return data as T
}

// ───────── Аутентификация ─────────
export const auth = {
  async signIn(login: string, password: string) {
    if (!sb) return L.signInLocal(login, password)
    const email = login.includes('@') ? login : `${login.trim().toLowerCase()}@${LOGIN_DOMAIN}`
    const { error } = await sb.auth.signInWithPassword({ email, password })
    if (error) throw new Error(error.message.includes('Invalid') ? 'Логин немесе құпиясөз қате' : error.message)
  },
  async signOut() { if (!sb) return L.signOutLocal(); await sb.auth.signOut() },
  async currentUserId(): Promise<string | null> {
    if (!sb) { await L.ensureBootstrap(); return L.sessionUserId() }
    const { data } = await sb.auth.getSession()
    return data.session?.user.id ?? null
  },
  async profile(): Promise<Profile | null> {
    const id = await this.currentUserId(); if (!id) return null
    const [p] = await db.list<Profile>('profiles', { eq: { id } })
    return p ?? null
  },
  onChange(cb: () => void) {
    if (!sb) return L.onLocalChange(cb)
    const { data } = sb.auth.onAuthStateChange(() => cb())
    return () => data.subscription.unsubscribe()
  },
  /** Жеке email бар болса — хат арқылы қалпына келтіру (Supabase) */
  async requestReset(email: string) {
    if (!sb) throw new Error('Жергілікті режимде құпиясөзді кітапханашы немесе әкімші қалпына келтіреді')
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + '#/reset' })
    if (error) err(error)
  },
  async setNewPassword(password: string) {
    if (!sb) throw new Error('Жергілікті режимде қолжетімсіз')
    const { error } = await sb.auth.updateUser({ password }); if (error) err(error)
  },
  async changePassword(oldP: string, newP: string) {
    if (!sb) return L.changeOwnPasswordLocal(oldP, newP)
    const { data } = await sb.auth.getUser()
    const { error: e1 } = await sb.auth.signInWithPassword({ email: data.user!.email!, password: oldP }); if (e1) throw new Error('Ескі құпиясөз қате')
    const { error } = await sb.auth.updateUser({ password: newP }); if (error) err(error)
  },
}

// ───────── Әкімшілік (Edge Function: admin-users) ─────────
export type NewUser = { login: string; password: string; full_name: string; role: string; grade?: number; letter?: string; email?: string; public_consent?: boolean }
async function adminFn(body: Row) {
  const { data, error } = await sb!.functions.invoke('admin-users', { body })
  if (error) err(error)
  if (data?.error) throw new Error(data.error)
  return data
}
export const admin = {
  async createUsers(users: NewUser[]): Promise<{ login: string; ok: boolean; error?: string }[]> {
    if (!sb) {
      const out = []
      for (const u of users) { try { await L.createUserLocal(u); out.push({ login: u.login, ok: true }) } catch (e: any) { out.push({ login: u.login, ok: false, error: e.message }) } }
      return out
    }
    return (await adminFn({ action: 'create', users })).results
  },
  async resetPassword(user_id: string, password: string) { if (!sb) return L.resetPasswordLocal(user_id, password); await adminFn({ action: 'reset_password', user_id, password }) },
  async setRole(user_id: string, role: string) { if (!sb) return db.update('profiles', { id: user_id }, { role }); await adminFn({ action: 'set_role', user_id, role }) },
  async deleteUser(user_id: string) { if (!sb) { L.remove('auth_users', { id: user_id }); return L.remove('profiles', { id: user_id }) } await adminFn({ action: 'delete', user_id }) },
  async backup(): Promise<string> { if (!sb) return L.exportAll(); return JSON.stringify(await adminFn({ action: 'backup' }), null, 1) },
}

// ───────── Оқушының өзі тіркелуі (Edge Function: self-register) ─────────
export type SelfReg = { code: string; full_name: string; class_id: string; login: string; password: string }
async function selfFn(body: Row) {
  const { data, error } = await sb!.functions.invoke('self-register', { body })
  if (data?.error) throw new Error(data.error)
  if (error) {
    // Edge Function қатесінің мәтінін оқу
    try { const j = await (error as any).context?.json?.(); if (j?.error) throw new Error(j.error) } catch (e: any) { if (e?.message) throw e }
    err(error)
  }
  return data
}
export const register = {
  async classes(): Promise<{ id: string; name: string }[]> {
    if (!sb) return L.selfRegisterClasses()
    return (await selfFn({ action: 'classes' })).classes
  },
  async submit(r: SelfReg) {
    if (!sb) { await L.selfRegisterLocal(r); return auth.signIn(r.login, r.password) }
    await selfFn({ action: 'register', ...r })
    await auth.signIn(r.login, r.password)
  },
}

// ───────── Файлдар ─────────
export async function uploadFile(bucket: 'covers' | 'ebooks' | 'audio' | 'media', file: File): Promise<string> {
  if (!sb) return L.putFile(file)
  const ext = file.name.split('.').pop()
  const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
  const { error } = await sb.storage.from(bucket).upload(path, file, { upsert: false, contentType: file.type })
  if (error) err(error)
  return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl
}
export const fileUrl = (u: string) => L.resolveFile(u)

// ───────── ЖИ «Зерек» ─────────
export const AI_ENABLED = MODE === 'supabase' && import.meta.env.VITE_AI_ENABLED !== 'false'
export async function askZerek(messages: { role: 'user' | 'assistant'; content: string }[], opts: { age: number; mode?: string; character?: string }) {
  if (!sb) throw new Error('offline')
  const { data, error } = await sb.functions.invoke('zerek', { body: { messages, ...opts } })
  if (error) err(error)
  if (data?.error) throw new Error(data.error)
  return data.text as string
}

// ───────── Нақты уақыт (Book Battle) ─────────
export function subscribeBattle(roomId: string, cb: () => void) {
  if (!sb) { const off = L.onLocalChange(cb); const t = setInterval(cb, 1500); return () => { off(); clearInterval(t) } }
  const ch = sb.channel('battle-' + roomId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'battle_rooms', filter: `id=eq.${roomId}` }, cb)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'battle_players', filter: `room_id=eq.${roomId}` }, cb)
    .subscribe()
  const t = setInterval(cb, 1500) // Realtime үзілсе де жаңарып тұрады
  return () => { sb.removeChannel(ch); clearInterval(t) }
}

export const local = L
