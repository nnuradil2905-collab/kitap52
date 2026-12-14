-- Бірінші әкімшіні тағайындау.
-- 1) Supabase → Authentication → Users → «Add user» → Email: admin@kitap52.school, құпиясөз, «Auto Confirm User» белгілеңіз.
-- 2) Төмендегі сұрауды SQL Editor-да орындаңыз (email өзгерсе, соны жазыңыз):
insert into profiles (id, login, full_name, role, reader_card_no)
select id, 'admin', 'Жүйе әкімшісі', 'admin', 'K52-ADMIN' from auth.users where email = 'admin@kitap52.school'
on conflict (id) do update set role = 'admin';
-- 3) Сайтқа логин: admin, құпиясөз: 1-қадамдағы құпиясөз.
