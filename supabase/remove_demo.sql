-- Сынақ (демо) деректерді нақты деректерге тимей жою
delete from xp_events where is_demo or user_id in (select id from profiles where is_demo);
delete from readings where is_demo or user_id in (select id from profiles where is_demo);
delete from loans where is_demo;
delete from book_copies where is_demo;
delete from auth.users where id in (select id from profiles where is_demo);
delete from classes where is_demo;
