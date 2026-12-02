begin;
select plan(4);

insert into public.invite_codes (code, max_uses) values ('R', 10);
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'ra@t.dev', '{"invite_code":"R","username":"reva"}'),
  ('00000000-0000-0000-0000-0000000000e2', 'rb@t.dev', '{"invite_code":"R","username":"revb"}');
insert into public.decks (id, owner_id, title, source, visibility) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e1', 'Pub', 'manual', 'public');
insert into public.cards (id, deck_id, position, type, front, back, answer_status) values
  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 1, 'basic', 'f', 'b', 'confirmed'),
  ('50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', 2, 'basic', 'f2', 'b2', 'confirmed');
insert into public.review_states (user_id, card_id, state, due) values
  ('00000000-0000-0000-0000-0000000000e1', '50000000-0000-0000-0000-000000000001', '{}', now() - interval '1 hour');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';

select is((select count(*)::int from public.review_states), 0, 'B cannot see A review state');
select lives_ok(
  $$insert into public.review_states (user_id, card_id, state, due) values ('00000000-0000-0000-0000-0000000000e2', '50000000-0000-0000-0000-000000000001', '{}', now())$$,
  'B can schedule a public card for themself');
select throws_ok(
  $$insert into public.review_states (user_id, card_id, state, due) values ('00000000-0000-0000-0000-0000000000e1', '50000000-0000-0000-0000-000000000002', '{}', now())$$,
  '42501', null, 'B cannot write A review state');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select results_eq(
  $$select due, new from public.due_counts(now()) where deck_id = '40000000-0000-0000-0000-000000000001'$$,
  $$values (1, 1)$$, 'owner sees 1 due and 1 new');

select * from finish();
rollback;
