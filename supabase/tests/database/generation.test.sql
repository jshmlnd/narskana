begin;
select plan(7);

insert into public.invite_codes (code, max_uses) values ('G', 10);
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', 'g@t.dev', '{"invite_code":"G","username":"userg"}');
insert into public.decks (id, owner_id, title, source, draft) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d1', 'D', 'upload', true);
insert into public.generations (id, user_id, deck_id) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-000000000001');

insert into public.cards (deck_id, position, type, source_number, stem, choices, correct_index, answer_status)
values ('20000000-0000-0000-0000-000000000001', 3, 'mcq', 3, 'Q', '{a,b}', 0, 'suggested');
insert into public.cards (deck_id, position, type, source_number, stem, choices, correct_index, answer_status)
values ('20000000-0000-0000-0000-000000000001', 3, 'mcq', 3, 'Q again', '{a,b}', 1, 'suggested')
on conflict (deck_id, source_number) do nothing; -- the form PostgREST sends for upsert(onConflict)
select is((select count(*)::int from public.cards where deck_id = '20000000-0000-0000-0000-000000000001'), 1, 'duplicate source_number ignored');

insert into public.situations (deck_id, text) values ('20000000-0000-0000-0000-000000000001', 'Situation 1:  Nurse');
insert into public.situations (deck_id, text) values ('20000000-0000-0000-0000-000000000001', 'situation 1: nurse') on conflict do nothing;
select is((select count(*)::int from public.situations where deck_id = '20000000-0000-0000-0000-000000000001'), 1, 'situation deduped by normalized text');

select is(
  (select count(*)::int from generate_series(1, 40) g where public.claim_chunk_call('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d1')),
  40, 'first 40 chunk calls allowed');
select is(public.claim_chunk_call('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d1'), false, '41st refused');
select is(public.claim_chunk_call('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d9'), false, 'other user refused');
select public.release_chunk_call('30000000-0000-0000-0000-000000000001');
select is(public.claim_chunk_call('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d1'), true, 'a released call can be claimed again');

select is(
  (select count(distinct id)::int from public.upsert_situations('20000000-0000-0000-0000-000000000001', array['SITUATION 1: nurse', 'Situation 2: new'])),
  2, 'upsert_situations returns ids for existing and new texts');

select * from finish();
rollback;
