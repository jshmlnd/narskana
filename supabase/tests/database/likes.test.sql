begin;
select plan(7);

insert into public.invite_codes (code, max_uses) values ('L', 10);
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000301', 'la@t.dev', '{"invite_code":"L","username":"like_a"}'),
  ('00000000-0000-0000-0000-000000000302', 'lb@t.dev', '{"invite_code":"L","username":"like_b"}');
insert into public.decks (id, owner_id, title, source, visibility) values
  ('80000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000301', 'Pub', 'manual', 'public'),
  ('80000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000301', 'Priv', 'manual', 'private');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000302","role":"authenticated"}';
select lives_ok($$insert into public.deck_likes (deck_id) values ('80000000-0000-0000-0000-000000000001')$$, 'B likes a public deck');
select throws_ok($$insert into public.deck_likes (deck_id) values ('80000000-0000-0000-0000-000000000001')$$, '23505', null, 'one like per person');
select throws_ok($$insert into public.deck_likes (deck_id) values ('80000000-0000-0000-0000-000000000002')$$, '42501', null, 'cannot like a private deck');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000301","role":"authenticated"}';
select is((select like_count from public.deck_like_counts where deck_id = '80000000-0000-0000-0000-000000000001'), 1, 'owner sees the like count');
select throws_ok($$insert into public.deck_likes (deck_id) values ('80000000-0000-0000-0000-000000000001')$$, '42501', null, 'owner cannot like own deck');
with d as (delete from public.deck_likes where deck_id = '80000000-0000-0000-0000-000000000001' returning 1)
select is((select count(*)::int from d), 0, 'owner cannot remove someone else''s like');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000302","role":"authenticated"}';
delete from public.deck_likes where deck_id = '80000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.deck_like_counts where deck_id = '80000000-0000-0000-0000-000000000001'), 0, 'B can unlike');

select * from finish();
rollback;
