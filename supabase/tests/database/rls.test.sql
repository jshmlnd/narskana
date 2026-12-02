begin;
select plan(7);

insert into public.invite_codes (code, max_uses) values ('T', 10);
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@t.dev', '{"invite_code":"T","username":"usera"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@t.dev', '{"invite_code":"T","username":"userb"}');

insert into public.decks (id, owner_id, title, source, visibility) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'A private', 'manual', 'private'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'A public', 'manual', 'public');
insert into public.cards (deck_id, position, type, front, back, answer_status) values
  ('10000000-0000-0000-0000-000000000001', 1, 'basic', 'f', 'b', 'confirmed'),
  ('10000000-0000-0000-0000-000000000002', 1, 'basic', 'f', 'b', 'confirmed');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';

select is((select count(*)::int from public.cards where deck_id = '10000000-0000-0000-0000-000000000001'), 0, 'B cannot see A private cards');
select is((select count(*)::int from public.decks where id = '10000000-0000-0000-0000-000000000001'), 0, 'B cannot see A private deck');
select is((select count(*)::int from public.cards where deck_id = '10000000-0000-0000-0000-000000000002'), 1, 'B can see A public cards');

with u as (update public.decks set title = 'hacked' where id = '10000000-0000-0000-0000-000000000002' returning 1)
select is((select count(*)::int from u), 0, 'B cannot update A deck');

select throws_ok(
  $$update public.profiles set plan = 'paid' where id = '00000000-0000-0000-0000-00000000000b'$$,
  '42501', null, 'B cannot change own plan');

select lives_ok(
  $$update public.profiles set bio = 'hi' where id = '00000000-0000-0000-0000-00000000000b'$$,
  'B can edit own bio');

select throws_ok(
  $$insert into public.cards (deck_id, position, type, front, back, answer_status) values ('10000000-0000-0000-0000-000000000002', 2, 'basic', 'x', 'y', 'confirmed')$$,
  '42501', null, 'B cannot add cards to A deck');

select * from finish();
rollback;
