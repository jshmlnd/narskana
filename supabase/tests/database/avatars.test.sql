begin;
select plan(3);

insert into public.invite_codes (code, max_uses) values ('V', 10);
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000201', 'va@t.dev', '{"invite_code":"V","username":"ava_a"}'),
  ('00000000-0000-0000-0000-000000000202', 'vb@t.dev', '{"invite_code":"V","username":"ava_b"}');

select is((select file_size_limit from storage.buckets where id = 'avatars'), 2097152::bigint, 'avatars bucket limited to 2 MB');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000201","role":"authenticated"}';
select lives_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('avatars', '00000000-0000-0000-0000-000000000201/me.png', '00000000-0000-0000-0000-000000000201')$$, 'user writes own folder');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('avatars', '00000000-0000-0000-0000-000000000202/me.png', '00000000-0000-0000-0000-000000000201')$$, '42501', null, 'user cannot write another user''s folder');

select * from finish();
rollback;
