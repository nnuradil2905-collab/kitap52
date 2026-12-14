-- ═══════════════════════════════════════════════════════════════
-- KITAP 52 — деректер қорының құрылымы (Supabase / PostgreSQL)
-- Supabase → SQL Editor → осы файлды толық орындаңыз.
-- ═══════════════════════════════════════════════════════════════
create extension if not exists pgcrypto;

-- ───────── Типтер ─────────
do $$ begin
  create type user_role as enum ('admin','librarian','teacher','student');
exception when duplicate_object then null; end $$;

-- ───────── Баптаулар ─────────
create table if not exists settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz default now()
);

-- ───────── Сыныптар ─────────
create table if not exists classes (
  id uuid primary key default gen_random_uuid(),
  grade int not null check (grade between 1 and 11),
  letter text not null,
  academic_year text not null default '2026-2027',
  teacher_id uuid,
  is_demo boolean not null default false,
  created_at timestamptz default now(),
  unique (grade, letter, academic_year)
);

-- ───────── Профильдер ─────────
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  login text unique not null,
  full_name text not null,
  role user_role not null default 'student',
  class_id uuid references classes(id) on delete set null,
  avatar text default '🦉',
  xp int not null default 0,
  reader_card_no text unique,
  daily_goal_pages int not null default 20,
  public_consent boolean not null default false, -- ата-ана келісімі: аты рейтингте/TV-де көрсетіле ала ма
  email text,
  active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz default now()
);
alter table classes drop constraint if exists classes_teacher_fk;
alter table classes add constraint classes_teacher_fk foreign key (teacher_id) references profiles(id) on delete set null;

-- ───────── Кітаптар ─────────
create table if not exists books (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author text not null,
  category text not null,
  year int,
  pages int,
  age_min int default 7,
  age_max int default 18,
  language text default 'қазақ',
  summary text,
  cover_url text,
  ebook_url text,
  ebook_format text check (ebook_format in ('pdf','epub')),
  ebook_permitted boolean not null default false, -- тек рұқсаты бар файлдар ашылады
  audio_url text,
  video_url text,
  isbn text,
  tags text[] default '{}',
  archived boolean not null default false,
  created_at timestamptz default now()
);
create index if not exists books_search on books using gin (to_tsvector('simple', title || ' ' || author));

create table if not exists book_copies (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  inventory_no text unique not null,
  status text not null default 'available' check (status in ('available','loaned','reserved','lost','written_off')),
  is_demo boolean not null default false,
  created_at timestamptz default now()
);

create table if not exists loans (
  id uuid primary key default gen_random_uuid(),
  copy_id uuid not null references book_copies(id),
  book_id uuid not null references books(id),
  user_id uuid not null references profiles(id) on delete cascade,
  issued_by uuid references profiles(id),
  issued_at timestamptz not null default now(),
  due_at timestamptz not null,
  returned_at timestamptz,
  extended_count int not null default 0,
  is_demo boolean not null default false
);

create table if not exists reservations (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active','fulfilled','cancelled')),
  created_at timestamptz default now()
);

-- ───────── Оқу ─────────
create table if not exists shelf (
  user_id uuid not null references profiles(id) on delete cascade,
  book_id uuid not null references books(id) on delete cascade,
  status text not null default 'want' check (status in ('want','reading','read')),
  favorite boolean not null default false,
  progress int not null default 0 check (progress between 0 and 100),
  last_location text,
  bookmarks jsonb not null default '[]',
  updated_at timestamptz default now(),
  primary key (user_id, book_id)
);

-- Расталған оқу: тест арқылы немесе кітапханашы/мұғалім растауы. Білім ағашы тек осыдан өседі.
create table if not exists readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  book_id uuid not null references books(id) on delete cascade,
  method text not null check (method in ('quiz','staff')),
  confirmed_by uuid references profiles(id),
  is_demo boolean not null default false,
  created_at timestamptz default now(),
  unique (user_id, book_id)
);

create table if not exists diary (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  book_id uuid references books(id) on delete set null,
  day date not null default current_date,
  pages int not null default 0,
  note text,
  teacher_comment text,
  created_at timestamptz default now()
);

create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  body text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz default now(),
  unique (book_id, user_id)
);

-- ───────── Тесттер ─────────
create table if not exists quizzes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  book_id uuid references books(id) on delete set null,
  world text,                 -- Kitapverse әлемі
  level int default 1,
  questions jsonb not null,   -- [{q, options[], answer:int, explain}]
  pass_percent int not null default 60,
  created_by uuid references profiles(id),
  created_at timestamptz default now()
);

create table if not exists quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references quizzes(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  score int not null,
  total int not null,
  passed boolean not null,
  answers jsonb,
  created_at timestamptz default now()
);

create table if not exists game_tasks (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('character','author','work','crossword','quest','fast')),
  prompt text not null,
  options jsonb not null,
  answer int not null,
  hint text
);

-- ───────── Ұпай және марапат ─────────
-- UNIQUE(user_id, kind, ref) — бір тапсырмаға қайталап ұпай алу мүмкін емес.
create table if not exists xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null,
  ref text not null,
  points int not null,
  is_demo boolean not null default false,
  created_at timestamptz default now(),
  unique (user_id, kind, ref)
);

create table if not exists awards (
  code text primary key,
  title text not null,
  description text not null,
  icon text not null,
  rule jsonb not null   -- {"type":"books","min":5} | {"type":"xp","min":1000} ...
);
create table if not exists user_awards (
  user_id uuid not null references profiles(id) on delete cascade,
  award_code text not null references awards(code) on delete cascade,
  created_at timestamptz default now(),
  primary key (user_id, award_code)
);

create table if not exists certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  kind text not null,
  code text unique not null default upper(substr(md5(random()::text),1,10)),
  issued_by uuid references profiles(id),
  issued_at timestamptz default now()
);

-- ───────── Мазмұн ─────────
create table if not exists news (
  id uuid primary key default gen_random_uuid(),
  title text not null, body text not null, image_url text,
  author_id uuid references profiles(id),
  published_at timestamptz default now()
);
create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  title text not null, description text, place text,
  kind text default 'event' check (kind in ('event','contest')),
  starts_at timestamptz not null, ends_at timestamptz,
  created_at timestamptz default now()
);
create table if not exists quotes (
  id uuid primary key default gen_random_uuid(),
  body text not null, author text not null
);
create table if not exists assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references profiles(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  book_id uuid references books(id) on delete set null,
  title text not null, note text, due_at date,
  created_at timestamptz default now()
);
create table if not exists recommendations (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references profiles(id) on delete cascade,
  to_user uuid references profiles(id) on delete cascade,
  to_class uuid references classes(id) on delete cascade,
  book_id uuid not null references books(id) on delete cascade,
  note text, created_at timestamptz default now()
);
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null, body text, read boolean default false,
  created_at timestamptz default now()
);
create table if not exists monthly_books (
  year int not null, month int not null check (month between 1 and 12),
  book_id uuid not null references books(id),
  plan text, tasks text, video_url text, author_info text, summary text,
  quiz_id uuid references quizzes(id) on delete set null,
  primary key (year, month)
);
create table if not exists mystery_books (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  hints text[] not null check (array_length(hints,1) = 3),
  active boolean default true
);

-- ───────── Book Battle ─────────
create table if not exists battle_rooms (
  id uuid primary key default gen_random_uuid(),
  pin text unique not null,
  host_id uuid references profiles(id) on delete set null,
  title text not null default 'Book Battle',
  mode text not null default 'solo' check (mode in ('solo','class','team')),
  seconds_per_q int not null default 20,
  questions jsonb not null,            -- жауаптарымен бірге (тек хостқа көрінеді)
  status text not null default 'lobby' check (status in ('lobby','question','reveal','finished')),
  current_index int not null default -1,
  question_started_at timestamptz,
  created_at timestamptz default now()
);
create table if not exists battle_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references battle_rooms(id) on delete cascade,
  user_id uuid references profiles(id) on delete set null,
  nickname text not null,
  team text,
  score int not null default 0,
  joined_at timestamptz default now()
);
create table if not exists battle_answers (
  room_id uuid not null references battle_rooms(id) on delete cascade,
  player_id uuid not null references battle_players(id) on delete cascade,
  q_index int not null,
  answer int not null,
  correct boolean not null,
  points int not null,
  created_at timestamptz default now(),
  primary key (player_id, q_index)
);

create table if not exists audit_log (
  id bigint generated always as identity primary key,
  user_id uuid, action text not null, details jsonb,
  created_at timestamptz default now()
);
