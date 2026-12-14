-- ═══════════════════════════════════════════════════════════════
-- KITAP 52 — оқушылардың өзі тіркелуі
-- Тіркеу коды тек әкімшіге көрінетін кестеде сақталады.
-- Тіркеуді «self-register» Edge Function жүргізеді (service role).
-- ═══════════════════════════════════════════════════════════════
create table if not exists app_secrets (
  key text primary key,
  value text not null,
  updated_at timestamptz default now()
);
alter table app_secrets enable row level security;
drop policy if exists "admin secrets" on app_secrets;
create policy "admin secrets" on app_secrets for all using (is_admin()) with check (is_admin());

-- Тіркеу қосулы ма — бұл ашық ақпарат (кодтың өзі емес)
insert into settings(key, value) values ('registration', '{"enabled": true}') on conflict (key) do nothing;
-- Бастапқы код: 6 таңбалы кездейсоқ. Әкімші кабинетінде өзгертіледі.
insert into app_secrets(key, value) values ('registration_code', upper(substr(md5(random()::text), 1, 6))) on conflict (key) do nothing;
