-- ═══════════════════════════════════════════════════════════════
-- KITAP 52 — Row Level Security және сервер функциялары
-- 001_schema.sql-ден кейін орындаңыз.
-- ═══════════════════════════════════════════════════════════════
alter table battle_players add column if not exists token uuid not null default gen_random_uuid();

-- ───────── Көмекші функциялар ─────────
create or replace function my_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and active
$$;
create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role() in ('admin','librarian'), false)
$$;
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role() = 'admin', false)
$$;
create or replace function is_teacher_of(student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles s join classes c on c.id = s.class_id
    where s.id = student and c.teacher_id = auth.uid()
  )
$$;
create or replace function can_see_user(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select u = auth.uid() or is_staff() or is_teacher_of(u)
$$;
create or replace function log_action(a text, d jsonb default '{}') returns void
language sql security definer set search_path = public as $$
  insert into audit_log(user_id, action, details) values (auth.uid(), a, d)
$$;

-- Көпшілікке көрсетілетін ат: тек келісім болса «Аты Т.», әйтпесе «Оқырман №…»
create or replace function public_name(p profiles) returns text
language sql immutable as $$
  select case when p.public_consent
    then split_part(p.full_name,' ',2) || ' ' || left(split_part(p.full_name,' ',1),1) || '.'
    else 'Оқырман №' || right(coalesce(p.reader_card_no, p.login), 4) end
$$;

-- ───────── RLS қосу ─────────
do $$ declare t text; begin
  foreach t in array array['settings','classes','profiles','books','book_copies','loans','reservations','shelf','readings',
    'diary','reviews','quizzes','quiz_attempts','game_tasks','xp_events','awards','user_awards','certificates','news','events',
    'quotes','assignments','recommendations','notifications','monthly_books','mystery_books','battle_rooms','battle_players',
    'battle_answers','audit_log'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- Ашық оқылатын каталог пен мазмұн
create policy "read settings" on settings for select using (true);
create policy "admin settings" on settings for all using (is_admin()) with check (is_admin());
create policy "read books" on books for select using (not archived or is_staff());
create policy "staff books" on books for all using (is_staff()) with check (is_staff());
create policy "read copies" on book_copies for select using (true);
create policy "staff copies" on book_copies for all using (is_staff()) with check (is_staff());
create policy "read news" on news for select using (true);
create policy "staff news" on news for all using (is_staff()) with check (is_staff());
create policy "read events" on events for select using (true);
create policy "staff events" on events for all using (is_staff()) with check (is_staff());
create policy "read quotes" on quotes for select using (true);
create policy "staff quotes" on quotes for all using (is_staff()) with check (is_staff());
create policy "read awards" on awards for select using (true);
create policy "staff awards" on awards for all using (is_staff()) with check (is_staff());
create policy "read monthly" on monthly_books for select using (true);
create policy "staff monthly" on monthly_books for all using (is_staff()) with check (is_staff());
create policy "read mystery" on mystery_books for select using (auth.uid() is not null);
create policy "staff mystery" on mystery_books for all using (is_staff()) with check (is_staff());
create policy "read tasks" on game_tasks for select using (my_role() in ('admin','librarian','teacher'));
create policy "staff tasks" on game_tasks for all using (is_staff()) with check (is_staff());
create policy "read classes" on classes for select using (auth.uid() is not null);
create policy "admin classes" on classes for all using (is_staff()) with check (is_staff());

-- Профильдер: өзі, мұғалімі, қызметкерлер
create policy "see profiles" on profiles for select using (can_see_user(id) or my_role() = 'teacher' and role <> 'student');
create policy "update own profile" on profiles for update using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from profiles where id = auth.uid())
              and xp = (select xp from profiles where id = auth.uid())
              and class_id is not distinct from (select class_id from profiles where id = auth.uid()));
create policy "admin profiles" on profiles for all using (is_staff()) with check (is_admin() or (is_staff() and role = 'student'));

-- Тесттер: сұрақтар жауабымен бірге тек қызметкерге; оқушы get_quiz() арқылы жауапсыз алады
create policy "staff quizzes" on quizzes for all using (my_role() in ('admin','librarian','teacher'))
  with check (my_role() in ('admin','librarian','teacher'));

-- Жеке деректер
create policy "own loans" on loans for select using (can_see_user(user_id));
create policy "staff loans" on loans for all using (is_staff()) with check (is_staff());
create policy "own reservations" on reservations for select using (can_see_user(user_id));
create policy "staff reservations" on reservations for all using (is_staff()) with check (is_staff());
create policy "own shelf" on shelf for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "see shelf" on shelf for select using (can_see_user(user_id));
create policy "see readings" on readings for select using (can_see_user(user_id));
create policy "own diary" on diary for all using (user_id = auth.uid()) with check (user_id = auth.uid() and teacher_comment is null);
create policy "see diary" on diary for select using (can_see_user(user_id));
create policy "teacher diary comment" on diary for update using (is_teacher_of(user_id) or is_staff());
create policy "read approved reviews" on reviews for select using (status = 'approved' or user_id = auth.uid() or is_staff());
create policy "write own review" on reviews for insert with check (user_id = auth.uid() and status = 'pending');
create policy "staff reviews" on reviews for all using (is_staff()) with check (is_staff());
create policy "see attempts" on quiz_attempts for select using (can_see_user(user_id));
create policy "see xp" on xp_events for select using (can_see_user(user_id));
create policy "see user awards" on user_awards for select using (can_see_user(user_id));
create policy "see certificates" on certificates for select using (can_see_user(user_id));
create policy "staff certificates" on certificates for all using (is_staff()) with check (is_staff());
create policy "teacher assignments" on assignments for all using (teacher_id = auth.uid() or is_staff()) with check (teacher_id = auth.uid() or is_staff());
create policy "student assignments" on assignments for select using (class_id = (select class_id from profiles where id = auth.uid()));
create policy "recs write" on recommendations for insert with check (from_id = auth.uid() and my_role() in ('admin','librarian','teacher'));
create policy "recs read" on recommendations for select using (from_id = auth.uid() or to_user = auth.uid()
  or to_class = (select class_id from profiles where id = auth.uid()) or is_staff());
create policy "own notifications" on notifications for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "battle host" on battle_rooms for all using (host_id = auth.uid() or is_staff()) with check (my_role() in ('admin','librarian','teacher'));
create policy "battle players read" on battle_players for select using (true);
create policy "battle answers host" on battle_answers for select using (
  exists (select 1 from battle_rooms r where r.id = room_id and (r.host_id = auth.uid() or is_staff())));
create policy "audit admin" on audit_log for select using (is_admin());

-- ═══════════════ ҰПАЙ ЖҮЙЕСІ ═══════════════
create or replace function xp_points(kind text) returns int language sql immutable as $$
  select case kind
    when 'quiz_pass' then 100 when 'review' then 30 when 'booktrailer' then 150
    when 'quiz_join' then 50 when 'monthly' then 200 when 'diary' then 10 when 'battle_win' then 300
    else 0 end
$$;

-- Ішкі: ұпай беру (қайталау UNIQUE арқылы бұғатталады), марапаттарды тексеру
create or replace function _grant_xp(u uuid, k text, r text) returns int
language plpgsql security definer set search_path = public as $$
declare p int := xp_points(k); inserted int;
begin
  insert into xp_events(user_id, kind, ref, points) values (u, k, r, p) on conflict do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then return 0; end if;
  update profiles set xp = xp + p where id = u;
  perform _check_awards(u);
  return p;
end $$;

create or replace function _check_awards(u uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a record; v int;
begin
  for a in select * from awards loop
    v := case a.rule->>'type'
      when 'books' then (select count(*) from readings where user_id = u)
      when 'xp' then (select xp from profiles where id = u)
      when 'reviews' then (select count(*) from reviews where user_id = u and status='approved')
      when 'quizzes' then (select count(distinct quiz_id) from quiz_attempts where user_id = u and passed)
      when 'diary' then (select count(distinct day) from diary where user_id = u)
      when 'battle_wins' then (select count(*) from xp_events where user_id = u and kind='battle_win')
      when 'monthly' then (select count(*) from xp_events where user_id = u and kind='monthly')
      when 'categories' then (select count(distinct b.category) from readings r join books b on b.id=r.book_id where r.user_id=u)
      else 0 end;
    if v >= (a.rule->>'min')::int then
      insert into user_awards(user_id, award_code) values (u, a.code) on conflict do nothing;
      if found then
        insert into notifications(user_id, title, body) values (u, 'Жаңа марапат: ' || a.title, a.description);
      end if;
    end if;
  end loop;
  -- 12 ай — 12 кітап сертификаты
  if (select count(*) from xp_events where user_id = u and kind='monthly' and ref like extract(year from now())::text || '-%') >= 12
     and not exists (select 1 from certificates where user_id=u and kind='12x12-' || extract(year from now())::text) then
    insert into certificates(user_id, title, kind) values (u, '«12 ай — 12 кітап» жобасын толық аяқтағаны үшін', '12x12-' || extract(year from now())::text);
    insert into notifications(user_id, title, body) values (u, 'Сертификат берілді!', '«12 ай — 12 кітап» сертификаты жеке кабинетіңізде.');
  end if;
end $$;

-- Қызметкер беретін ұпай (буктрейлер, айлық тапсырма т.б.)
create or replace function grant_xp(target uuid, kind text, ref text) returns int
language plpgsql security definer set search_path = public as $$
begin
  if not (is_staff() or is_teacher_of(target)) then raise exception 'Рұқсат жоқ'; end if;
  if kind not in ('booktrailer','monthly','review','quiz_pass','quiz_join','diary','battle_win') then raise exception 'Белгісіз түр'; end if;
  perform log_action('grant_xp', jsonb_build_object('target',target,'kind',kind,'ref',ref));
  return _grant_xp(target, kind, ref);
end $$;

-- ═══════════════ ТЕСТТЕР ═══════════════
-- Оқушыға тест жауапсыз беріледі
create or replace function get_quiz(qid uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'title', title, 'book_id', book_id, 'world', world, 'level', level,
    'pass_percent', pass_percent,
    'questions', (select jsonb_agg(jsonb_build_object('q', e->'q', 'options', e->'options')) from jsonb_array_elements(questions) e))
  from quizzes where id = qid
$$;
create or replace function list_quizzes() returns table(id uuid, title text, book_id uuid, world text, level int, count int)
language sql stable security definer set search_path = public as $$
  select id, title, book_id, world, level, jsonb_array_length(questions) from quizzes order by world nulls first, level, title
$$;

-- Тексеру серверде: ұпай, оқуды растау, ағаш өсуі
create or replace function submit_quiz(qid uuid, answers int[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare qz quizzes; total int; score int := 0; i int; passed boolean; gained int := 0; correct int[] := '{}';
begin
  if auth.uid() is null then raise exception 'Жүйеге кіріңіз'; end if;
  select * into qz from quizzes where id = qid;
  if not found then raise exception 'Тест табылмады'; end if;
  total := jsonb_array_length(qz.questions);
  for i in 0..total-1 loop
    correct := correct || (qz.questions->i->>'answer')::int;
    if answers[i+1] = (qz.questions->i->>'answer')::int then score := score + 1; end if;
  end loop;
  passed := score * 100 >= qz.pass_percent * total;
  insert into quiz_attempts(quiz_id, user_id, score, total, passed, answers) values (qid, auth.uid(), score, total, passed, to_jsonb(answers));
  gained := gained + _grant_xp(auth.uid(), 'quiz_join', qid::text);
  if passed then
    gained := gained + _grant_xp(auth.uid(), 'quiz_pass', qid::text);
    if qz.book_id is not null then
      insert into readings(user_id, book_id, method) values (auth.uid(), qz.book_id, 'quiz') on conflict do nothing;
      insert into shelf(user_id, book_id, status, progress) values (auth.uid(), qz.book_id, 'read', 100)
        on conflict (user_id, book_id) do update set status='read', progress=100, updated_at=now();
      -- айдың кітабы болса — айлық тапсырма
      if exists (select 1 from monthly_books m where m.book_id = qz.book_id and m.year = extract(year from now())) then
        gained := gained + _grant_xp(auth.uid(), 'monthly',
          (select m.year || '-' || m.month from monthly_books m where m.book_id = qz.book_id and m.year = extract(year from now()) limit 1));
      end if;
    end if;
  end if;
  perform _check_awards(auth.uid());
  return jsonb_build_object('score', score, 'total', total, 'passed', passed, 'xp', gained, 'correct', to_jsonb(correct),
    'explain', (select jsonb_agg(e->'explain') from jsonb_array_elements(qz.questions) e));
end $$;

-- Қызметкер оқуды растайды (мысалы, ауызша әңгімелесуден кейін)
create or replace function confirm_reading(target uuid, book uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (is_staff() or is_teacher_of(target)) then raise exception 'Рұқсат жоқ'; end if;
  insert into readings(user_id, book_id, method, confirmed_by) values (target, book, 'staff', auth.uid()) on conflict do nothing;
  insert into shelf(user_id, book_id, status, progress) values (target, book, 'read', 100)
    on conflict (user_id, book_id) do update set status='read', progress=100;
  perform _check_awards(target);
  perform log_action('confirm_reading', jsonb_build_object('target',target,'book',book));
end $$;

-- ═══════════════ КҮНДЕЛІК және ПІКІР ═══════════════
create or replace function add_diary(book uuid, pages int, note text) returns int
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Жүйеге кіріңіз'; end if;
  insert into diary(user_id, book_id, pages, note) values (auth.uid(), book, greatest(pages,0), note);
  return _grant_xp(auth.uid(), 'diary', current_date::text); -- күніне бір рет
end $$;

create or replace function moderate_review(rid uuid, approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r reviews;
begin
  if not is_staff() then raise exception 'Рұқсат жоқ'; end if;
  update reviews set status = case when approve then 'approved' else 'rejected' end where id = rid returning * into r;
  if approve then perform _grant_xp(r.user_id, 'review', r.book_id::text); end if;
end $$;

-- ═══════════════ КІТАП БЕРУ / ҚАБЫЛДАУ ═══════════════
create or replace function issue_loan(student uuid, inventory text, days int default 14) returns uuid
language plpgsql security definer set search_path = public as $$
declare c book_copies; lid uuid;
begin
  if not is_staff() then raise exception 'Рұқсат жоқ'; end if;
  select * into c from book_copies where inventory_no = inventory for update;
  if not found then raise exception 'Инвентарлық нөмір табылмады: %', inventory; end if;
  if c.status = 'loaned' then raise exception 'Бұл дана қазір берілген'; end if;
  insert into loans(copy_id, book_id, user_id, issued_by, due_at)
    values (c.id, c.book_id, student, auth.uid(), now() + make_interval(days => days)) returning id into lid;
  update book_copies set status = 'loaned' where id = c.id;
  update reservations set status='fulfilled' where book_id = c.book_id and user_id = student and status='active';
  insert into shelf(user_id, book_id, status) values (student, c.book_id, 'reading') on conflict (user_id, book_id) do update set status = 'reading';
  insert into notifications(user_id, title, body) values (student, 'Кітап берілді',
    'Қайтару мерзімі: ' || to_char(now() + make_interval(days => days), 'DD.MM.YYYY'));
  perform log_action('issue_loan', jsonb_build_object('student',student,'inventory',inventory));
  return lid;
end $$;

create or replace function return_loan(inventory text) returns void
language plpgsql security definer set search_path = public as $$
declare c book_copies;
begin
  if not is_staff() then raise exception 'Рұқсат жоқ'; end if;
  select * into c from book_copies where inventory_no = inventory;
  if not found then raise exception 'Инвентарлық нөмір табылмады'; end if;
  update loans set returned_at = now() where copy_id = c.id and returned_at is null;
  update book_copies set status = 'available' where id = c.id;
  perform log_action('return_loan', jsonb_build_object('inventory',inventory));
end $$;

create or replace function extend_loan(lid uuid, days int default 7) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Рұқсат жоқ'; end if;
  update loans set due_at = due_at + make_interval(days => days), extended_count = extended_count + 1 where id = lid and returned_at is null;
end $$;

create or replace function reserve_book(book uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Брондау үшін жүйеге кіріңіз'; end if;
  if exists (select 1 from reservations where book_id=book and user_id=auth.uid() and status='active') then
    raise exception 'Бұл кітап сізге бронданған'; end if;
  if (select count(*) from reservations where user_id=auth.uid() and status='active') >= 3 then
    raise exception 'Бір мезгілде 3 кітаптан артық брондауға болмайды'; end if;
  insert into reservations(book_id, user_id) values (book, auth.uid());
end $$;
create or replace function cancel_reservation(rid uuid) returns void
language sql security definer set search_path = public as $$
  update reservations set status='cancelled' where id = rid and (user_id = auth.uid() or is_staff())
$$;

-- ═══════════════ ЖАРИЯ СТАТИСТИКА (жеке деректерсіз) ═══════════════
create or replace function public_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'books', (select count(*) from books where not archived),
    'copies', (select count(*) from book_copies where not is_demo and status <> 'written_off'),
    'readers', (select count(*) from profiles where role='student' and active and not is_demo),
    'reads', (select count(*) from readings where not is_demo),
    'active_today', (select count(distinct user_id) from (
        select user_id from diary where day = current_date
        union select user_id from quiz_attempts where created_at::date = current_date
        union select user_id from shelf where updated_at::date = current_date) x),
    'new_books', (select count(*) from books where created_at > now() - interval '30 days' and not archived),
    'top_reader', (select public_name(p) || ' · ' || coalesce(c.grade || c.letter, '') from profiles p
        left join classes c on c.id = p.class_id
        join xp_events e on e.user_id = p.id and e.created_at > date_trunc('month', now())
        where p.role='student' and not p.is_demo group by p.id, c.grade, c.letter order by sum(e.points) desc limit 1),
    'top_class', (select c.grade || ' «' || c.letter || '»' from classes c join profiles p on p.class_id=c.id
        join xp_events e on e.user_id=p.id and e.created_at > date_trunc('month', now())
        where not c.is_demo group by c.id order by sum(e.points) desc limit 1),
    'top_book', (select b.title from books b join readings r on r.book_id=b.id group by b.id order by count(*) desc limit 1)
  )
$$;

create or replace function leaderboard(lim int default 20) returns table(name text, class text, xp int, books bigint, avatar text)
language sql stable security definer set search_path = public as $$
  select public_name(p), coalesce(c.grade || c.letter, ''), p.xp,
    (select count(*) from readings r where r.user_id=p.id), p.avatar
  from profiles p left join classes c on c.id=p.class_id
  where p.role='student' and p.active order by p.xp desc limit lim
$$;

create or replace function class_leaderboard() returns table(class text, grade int, xp bigint, books bigint, students bigint)
language sql stable security definer set search_path = public as $$
  select c.grade || ' «' || c.letter || '»', c.grade, coalesce(sum(p.xp),0),
    (select count(*) from readings r join profiles s on s.id=r.user_id where s.class_id=c.id), count(p.id)
  from classes c left join profiles p on p.class_id=c.id and p.role='student' and p.active
  group by c.id order by 3 desc
$$;

create or replace function weekly_leaders(lim int default 10) returns table(name text, class text, points bigint, avatar text)
language sql stable security definer set search_path = public as $$
  select public_name(p), coalesce(c.grade || c.letter, ''), sum(e.points), p.avatar
  from xp_events e join profiles p on p.id = e.user_id left join classes c on c.id = p.class_id
  where e.created_at > now() - interval '7 days' and p.role = 'student' and p.active
  group by p.id, c.grade, c.letter order by 3 desc limit lim
$$;

-- Білім орманы: әр оқушы — бір ағаш. Аты тек келісім болса көрінеді.
create or replace function forest() returns table(id uuid, name text, class_id uuid, class text, grade int, books bigint, awards jsonb, is_me boolean)
language sql stable security definer set search_path = public as $$
  select p.id, public_name(p), c.id, coalesce(c.grade || ' «' || c.letter || '»',''), c.grade,
    (select count(*) from readings r where r.user_id=p.id),
    (select coalesce(jsonb_agg(jsonb_build_object('title',a.title,'icon',a.icon)),'[]') from user_awards ua join awards a on a.code=ua.award_code where ua.user_id=p.id),
    p.id = auth.uid()
  from profiles p left join classes c on c.id=p.class_id
  where p.role='student' and p.active
$$;

create or replace function book_ratings() returns table(book_id uuid, rating numeric, reviews bigint, reads bigint)
language sql stable security definer set search_path = public as $$
  select b.id, round(avg(rv.rating)::numeric,1), count(rv.id) filter (where rv.status='approved'),
    (select count(*) from readings r where r.book_id=b.id)
  from books b left join reviews rv on rv.book_id=b.id and rv.status='approved' group by b.id
$$;

-- ═══════════════ BOOK BATTLE ═══════════════
create or replace function battle_create(t text, m text, secs int, qs jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p text; r battle_rooms;
begin
  if my_role() not in ('admin','librarian','teacher') then raise exception 'Ойын бөлмесін тек мұғалім немесе кітапханашы ашады'; end if;
  loop
    p := lpad((floor(random()*1000000))::int::text, 6, '0');
    exit when not exists (select 1 from battle_rooms where pin = p and status <> 'finished');
  end loop;
  insert into battle_rooms(pin, host_id, title, mode, seconds_per_q, questions) values (p, auth.uid(), t, m, secs, qs) returning * into r;
  return to_jsonb(r);
end $$;

-- Ойыншыға күй: ағымдағы сұрақ ЖАУАБЫНСЫЗ
create or replace function battle_state(p text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', r.id, 'title', r.title, 'mode', r.mode, 'status', r.status, 'index', r.current_index,
    'total', jsonb_array_length(r.questions), 'seconds', r.seconds_per_q, 'started_at', r.question_started_at,
    'question', case when r.current_index >= 0 and r.status in ('question','reveal') then jsonb_build_object(
        'q', r.questions->r.current_index->'q', 'options', r.questions->r.current_index->'options',
        'answer', case when r.status = 'reveal' then r.questions->r.current_index->'answer' end) end,
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id',id,'nickname',nickname,'team',team,'score',score) order by score desc),'[]')
                from battle_players where room_id = r.id))
  from battle_rooms r where r.pin = p and r.created_at > now() - interval '1 day'
$$;

create or replace function battle_join(p text, nick text, team text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r battle_rooms; pl battle_players;
begin
  select * into r from battle_rooms where pin = p and status <> 'finished';
  if not found then raise exception 'Мұндай PIN-кодты бөлме табылмады'; end if;
  if length(trim(nick)) < 2 then raise exception 'Атыңызды жазыңыз'; end if;
  insert into battle_players(room_id, user_id, nickname, team) values (r.id, auth.uid(), left(trim(nick),24), team) returning * into pl;
  return jsonb_build_object('player_id', pl.id, 'token', pl.token, 'room_id', r.id);
end $$;

create or replace function battle_answer(pid uuid, tok uuid, ans int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pl battle_players; r battle_rooms; ok boolean; pts int := 0; elapsed numeric;
begin
  select * into pl from battle_players where id = pid and token = tok;
  if not found then raise exception 'Ойыншы табылмады'; end if;
  select * into r from battle_rooms where id = pl.room_id;
  if r.status <> 'question' then raise exception 'Жауап қабылдау уақыты аяқталды'; end if;
  elapsed := extract(epoch from now() - r.question_started_at);
  if elapsed > r.seconds_per_q + 1 then raise exception 'Уақыт бітті'; end if;
  ok := ans = (r.questions->r.current_index->>'answer')::int;
  if ok then pts := 500 + greatest(0, round(500 * (1 - elapsed / r.seconds_per_q)))::int; end if;
  insert into battle_answers(room_id, player_id, q_index, answer, correct, points) values (r.id, pid, r.current_index, ans, ok, pts);
  update battle_players set score = score + pts where id = pid;
  return jsonb_build_object('received', true);
exception when unique_violation then raise exception 'Сіз бұл сұраққа жауап бердіңіз';
end $$;

create or replace function battle_control(rid uuid, action text) returns void
language plpgsql security definer set search_path = public as $$
declare r battle_rooms; winner battle_players;
begin
  select * into r from battle_rooms where id = rid;
  if r.host_id <> auth.uid() and not is_staff() then raise exception 'Тек бөлме иесі басқарады'; end if;
  if action = 'next' then
    if r.current_index + 1 >= jsonb_array_length(r.questions) then action := 'finish';
    else update battle_rooms set status='question', current_index=current_index+1, question_started_at=now() where id = rid; end if;
  elsif action = 'reveal' then update battle_rooms set status='reveal' where id = rid;
  end if;
  if action = 'finish' then
    update battle_rooms set status='finished' where id = rid;
    select * into winner from battle_players where room_id = rid and user_id is not null order by score desc limit 1;
    if winner.user_id is not null and winner.score > 0 and (select count(*) from battle_players where room_id=rid) >= 2 then
      perform _grant_xp(winner.user_id, 'battle_win', rid::text);
    end if;
    -- қатысушыларға «викторинаға қатысу» ұпайы
    perform _grant_xp(p.user_id, 'quiz_join', 'battle-' || rid::text) from battle_players p where p.room_id = rid and p.user_id is not null;
  end if;
end $$;

create or replace function battle_answers_count(rid uuid, idx int) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from battle_answers where room_id = rid and q_index = idx
$$;

-- ═══════════════ ОҚУ ЖЫЛЫН АУЫСТЫРУ ═══════════════
create or replace function rollover_year(new_year text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Тек әкімші'; end if;
  -- 11-сынып түлектері белсенді емес болады, қалғандары бір сыныпқа көшеді
  update profiles set active = false where class_id in (select id from classes where grade = 11);
  update classes set grade = grade + 1, academic_year = new_year where grade < 11;
  update classes set academic_year = new_year || ' (түлек)' where grade = 11;
  perform log_action('rollover_year', jsonb_build_object('year', new_year));
end $$;

-- ═══════════════ REALTIME ═══════════════
alter publication supabase_realtime add table battle_rooms, battle_players;

-- ═══════════════ STORAGE ═══════════════
insert into storage.buckets (id, name, public) values ('covers','covers', true) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('ebooks','ebooks', true) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('audio','audio', true) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('media','media', true) on conflict do nothing;
create policy "public read files" on storage.objects for select using (bucket_id in ('covers','ebooks','audio','media'));
create policy "staff upload files" on storage.objects for insert with check (bucket_id in ('covers','ebooks','audio','media') and is_staff());
create policy "staff update files" on storage.objects for update using (is_staff());
create policy "staff delete files" on storage.objects for delete using (is_staff());
create policy "avatar upload" on storage.objects for insert with check (bucket_id = 'media' and auth.uid() is not null and (storage.foldername(name))[1] = auth.uid()::text);

-- Бастапқы баптаулар
insert into settings(key, value) values
  ('school', '{"name":"№52 Б.Аралбаев атындағы орта мектеп","logo":null,"theme":"default","loan_days":14}'),
  ('tv', '{"slide_seconds":12}')
on conflict do nothing;
