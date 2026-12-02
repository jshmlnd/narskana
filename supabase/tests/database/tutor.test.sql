begin;
select plan(2);

insert into public.invite_codes (code, max_uses) values ('TU', 10);
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000501', 'ta@t.dev', '{"invite_code":"TU","username":"tutor_a"}'),
  ('00000000-0000-0000-0000-000000000502', 'tb@t.dev', '{"invite_code":"TU","username":"tutor_b"}');
insert into public.decks (id, owner_id, title, source, visibility) values
  ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000501', 'Pub', 'manual', 'public');
insert into public.tutor_messages (user_id, deck_id, role, content) values
  ('00000000-0000-0000-0000-000000000501', 'a0000000-0000-0000-0000-000000000001', 'user', 'my private question');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000502","role":"authenticated"}';
select is((select count(*)::int from public.tutor_messages), 0, 'B cannot read A''s tutor chat');
select throws_ok($$insert into public.tutor_messages (user_id, deck_id, role, content) values ('00000000-0000-0000-0000-000000000502', 'a0000000-0000-0000-0000-000000000001', 'assistant', 'fake')$$, '42501', null, 'clients cannot write tutor messages');

select * from finish();
rollback;
