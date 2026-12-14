export type Role = 'admin' | 'librarian' | 'teacher' | 'student'
export const ROLE_LABEL: Record<Role, string> = { admin: 'Әкімші', librarian: 'Кітапханашы', teacher: 'Мұғалім', student: 'Оқушы' }

export interface Profile {
  id: string; login: string; full_name: string; role: Role; class_id: string | null; avatar: string; xp: number
  reader_card_no: string | null; daily_goal_pages: number; public_consent: boolean; email?: string | null; active: boolean; is_demo?: boolean
  created_at?: string
}
export interface ClassRow { id: string; grade: number; letter: string; academic_year: string; teacher_id: string | null; is_demo?: boolean }
export interface Book {
  id: string; title: string; author: string; category: string; year: number | null; pages: number | null; age_min: number; age_max: number
  language: string; summary: string | null; cover_url: string | null; ebook_url: string | null; ebook_format: 'pdf' | 'epub' | null
  ebook_permitted: boolean; audio_url: string | null; video_url: string | null; isbn: string | null; archived: boolean; created_at?: string
}
export interface Copy { id: string; book_id: string; inventory_no: string; status: string; is_demo?: boolean }
export interface Loan { id: string; copy_id: string; book_id: string; user_id: string; issued_at: string; due_at: string; returned_at: string | null; extended_count: number; is_demo?: boolean }
export interface Reservation { id: string; book_id: string; user_id: string; status: string; created_at: string }
export interface ShelfRow { user_id: string; book_id: string; status: 'want' | 'reading' | 'read'; favorite: boolean; progress: number; last_location: string | null; bookmarks: { loc: string; label: string }[]; updated_at?: string }
export interface Reading { id: string; user_id: string; book_id: string; method: string; created_at: string; is_demo?: boolean }
export interface Diary { id: string; user_id: string; book_id: string | null; day: string; pages: number; note: string | null; teacher_comment: string | null }
export interface Review { id: string; book_id: string; user_id: string; rating: number; body: string; status: string; created_at: string }
export interface QuizQ { q: string; options: string[]; answer?: number; explain?: string }
export interface Quiz { id: string; title: string; book_id: string | null; world: string | null; level: number; questions: QuizQ[]; pass_percent: number }
export interface QuizAttempt { id: string; quiz_id: string; user_id: string; score: number; total: number; passed: boolean; created_at: string }
export interface XpEvent { id: string; user_id: string; kind: string; ref: string; points: number; created_at: string; is_demo?: boolean }
export interface Award { code: string; title: string; description: string; icon: string; rule: { type: string; min: number } }
export interface Certificate { id: string; user_id: string; title: string; kind: string; code: string; issued_at: string }
export interface News { id: string; title: string; body: string; image_url: string | null; published_at: string }
export interface EventRow { id: string; title: string; description: string | null; place: string | null; kind: string; starts_at: string; ends_at: string | null }
export interface Quote { id: string; body: string; author: string }
export interface Assignment { id: string; teacher_id: string; class_id: string; book_id: string | null; title: string; note: string | null; due_at: string | null; created_at: string }
export interface Notification { id: string; user_id: string; title: string; body: string | null; read: boolean; created_at: string }
export interface Monthly { year: number; month: number; book_id: string; plan: string | null; tasks: string | null; video_url: string | null; author_info: string | null; summary: string | null; quiz_id: string | null }
export interface Mystery { id: string; book_id: string; hints: string[]; active: boolean }
export interface GameTask { id: string; kind: string; prompt: string; options: string[]; answer: number; hint: string | null }

export interface PublicStats { books: number; copies: number; readers: number; reads: number; active_today: number; new_books: number; top_reader: string | null; top_class: string | null; top_book: string | null }
export interface ForestTree { id: string; name: string; class_id: string | null; class: string; grade: number | null; books: number; awards: { title: string; icon: string }[]; is_me: boolean }
export interface BattleState {
  id: string; title: string; mode: string; status: 'lobby' | 'question' | 'reveal' | 'finished'; index: number; total: number; seconds: number
  started_at: string | null; question: { q: string; options: string[]; answer?: number } | null
  players: { id: string; nickname: string; team: string | null; score: number }[]
}
