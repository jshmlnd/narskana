begin;
select plan(17);

insert into public.invite_codes (code, max_uses) values ('S', 10);
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000f1', 'sa@t.dev', '{"invite_code":"S","username":"soca"}'),
  ('00000000-0000-0000-0000-0000000000f2', 'sb@t.dev', '{"invite_code":"S","username":"socb"}');

-- A: public deck P (3 cards, 2 sharing one situation, 1 confirmed), private deck Q, draft deck D
insert into public.decks (id, owner_id, title, subject, source, visibility) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000f1', 'Pub', 'CHN', 'upload', 'public'),
  ('60000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000f1', 'Priv', null, 'manual', 'private');
insert into public.decks (id, owner_id, title, source, draft) values
  ('60000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000f1', 'Draft', 'upload', true);
insert into public.situations (id, deck_id, text) values
  ('61000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', 'Situation 1: Nurse Larry');
insert into public.cards (id, deck_id, position, type, situation_id, source_number, stem, choices, correct_index, rationale, answer_status) values
  ('62000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', 1, 'mcq', '61000000-0000-0000-0000-000000000001', 1, 'Q1', '{a,b}', 0, 'r1', 'confirmed'),
  ('62000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000001', 2, 'mcq', '61000000-0000-0000-0000-000000000001', 2, 'Q2', '{a,b}', 1, 'r2', 'suggested'),
  ('62000000-0000-0000-0000-000000000003', '60000000-0000-0000-0000-000000000001', 3, 'mcq', null, 3, 'Q3', '{a,b,c}', 2, 'r3', 'suggested');
insert into public.cards (deck_id, position, type, front, back, answer_status) values
  ('60000000-0000-0000-0000-000000000002', 1, 'basic', 'f', 'b', 'confirmed');
-- B studied P
insert into public.review_states (user_id, card_id, state, due) values
  ('00000000-0000-0000-0000-0000000000f2', '62000000-0000-0000-0000-000000000001', '{}', now() - interval '1 hour');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';

select throws_ok($$update public.decks set visibility = 'public' where id = '60000000-0000-0000-0000-000000000003'$$, '23514', null, 'a draft cannot be public');
select throws_ok($$update public.decks set unlisted_by_admin = false where id = '60000000-0000-0000-0000-000000000001'$$, '42501', null, 'owner cannot touch unlisted_by_admin');
select throws_ok($$update public.decks set owner_id = '00000000-0000-0000-0000-0000000000f2' where id = '60000000-0000-0000-0000-000000000001'$$, '42501', null, 'owner cannot hand a deck to someone else');
select lives_ok($$update public.decks set title = 'Pub' where id = '60000000-0000-0000-0000-000000000001'$$, 'owner can rename');

-- B imports P
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select is((select card_count from public.deck_card_counts where deck_id = '60000000-0000-0000-0000-000000000001'), 3, 'counts visible for public deck');
select is((select confirmed_count from public.deck_card_counts where deck_id = '60000000-0000-0000-0000-000000000001'), 1, 'confirmed count');
select is((select count(*)::int from public.deck_card_counts where deck_id = '60000000-0000-0000-0000-000000000002'), 0, 'no counts for private deck');
select throws_ok($$select public.import_deck('60000000-0000-0000-0000-000000000002')$$, 'not_found', 'cannot import a private deck');

create temp table imported as select public.import_deck('60000000-0000-0000-0000-000000000001') as id;
select results_eq(
  $$select owner_id, source, imported_from, visibility, title, subject from public.decks where id = (select id from imported)$$,
  $$values ('00000000-0000-0000-0000-0000000000f2'::uuid, 'import'::text, '60000000-0000-0000-0000-000000000001'::uuid, 'private'::text, 'Pub'::text, 'CHN'::text)$$,
  'copy is B''s private import');
select is((select count(*)::int from public.cards where deck_id = (select id from imported)), 3, 'all cards copied');
select is((select count(*)::int from public.situations where deck_id = (select id from imported)), 1, 'situation copied once');
select is(
  (select count(distinct c.situation_id)::int from public.cards c join public.situations s on s.id = c.situation_id
    where c.deck_id = (select id from imported) and s.deck_id = (select id from imported)),
  1, 'both linked cards point at the copied situation');
select is((select count(*)::int from public.cards where deck_id = (select id from imported) and answer_status = 'confirmed'), 1, 'answer statuses copied');
select is((select rationale from public.cards where deck_id = (select id from imported) and source_number = 3), 'r3', 'card content copied');

-- A makes P private; B loses it from due_counts
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
update public.decks set visibility = 'private' where id = '60000000-0000-0000-0000-000000000001';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select is((select count(*)::int from public.due_counts(now()) where deck_id = '60000000-0000-0000-0000-000000000001'), 0, 'private deck leaves B''s due list');
select is((select count(*)::int from public.decks where id = '60000000-0000-0000-0000-000000000001'), 0, 'and is invisible to B');

-- unlisted (set by superuser) cannot be made public by the owner
reset role;
update public.decks set unlisted_by_admin = true where id = '60000000-0000-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select throws_ok($$update public.decks set visibility = 'public' where id = '60000000-0000-0000-0000-000000000001'$$, '23514', null, 'unlisted deck cannot go public');

select * from finish();
rollback;
