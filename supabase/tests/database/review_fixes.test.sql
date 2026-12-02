begin;
select plan(4);

insert into public.invite_codes (code, max_uses) values ('RF', 10);
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000401', 'rf@t.dev', '{"invite_code":"RF","username":"rf_owner"}');
insert into public.decks (id, owner_id, title, source, unlisted_by_admin) values
  ('90000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000401', 'Unlisted', 'upload', true),
  ('90000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000401', 'Fine', 'manual', false);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000401","role":"authenticated"}';
select throws_ok($$select public.import_deck('90000000-0000-0000-0000-000000000001')$$, 'not_found', 'an unlisted deck cannot be copied out of its unlisting');
select lives_ok($$select public.import_deck('90000000-0000-0000-0000-000000000002')$$, 'owner can still copy a normal deck');

select throws_ok($$update public.profiles set avatar_url = 'https://tracker.example/pixel.png' where id = '00000000-0000-0000-0000-000000000401'$$, '23514', null, 'avatar must be the user''s own uploaded file');
select lives_ok($$update public.profiles set avatar_url = '00000000-0000-0000-0000-000000000401/avatar-1764600000000.png' where id = '00000000-0000-0000-0000-000000000401'$$, 'own avatar path is accepted');

select * from finish();
rollback;
