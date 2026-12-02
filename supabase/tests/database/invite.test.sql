begin;
select plan(7);

insert into public.invite_codes (code, max_uses) values ('ONE', 1), ('MANY', 5);
insert into public.invite_codes (code, max_uses, disabled) values ('OFF', 5, true);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-0000000000a1', 'a@test.dev', '{"invite_code":"ONE","username":"ana"}');

select is((select username from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'), 'ana', 'valid code creates profile');
select is((select uses from public.invite_codes where code = 'ONE'), 1, 'valid code increments uses');
select is((select plan from public.profiles where username = 'ana'), 'free', 'new users are on the free plan');

select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000a2', 'b@test.dev', '{"invite_code":"ONE","username":"bea"}')$$,
  'invalid_invite', 'used-up code is rejected');
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000a3', 'c@test.dev', '{"invite_code":"OFF","username":"cai"}')$$,
  'invalid_invite', 'disabled code is rejected');
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000a4', 'd@test.dev', '{"username":"dan"}')$$,
  'invalid_invite', 'missing code is rejected');
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000a5', 'e@test.dev', '{"invite_code":"NOPE","username":"eve"}')$$,
  'invalid_invite', 'unknown code is rejected');

select * from finish();
rollback;
