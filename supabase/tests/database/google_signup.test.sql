begin;
select plan(7);

insert into public.invite_codes (code, max_uses) values ('GOOG', 1);

-- A Google sign-up has no invite code: the account is created, but without a profile.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
values ('00000000-0000-0000-0000-0000000000b1', 'g1@test.dev', '{"provider":"google"}', '{"full_name":"Gia"}'),
       ('00000000-0000-0000-0000-0000000000b2', 'g2@test.dev', '{"provider":"google"}', '{"full_name":"Gus"}');
select is((select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'), 0, 'google sign-up creates no profile');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';

select throws_ok($$select public.claim_invite('NOPE', 'gia')$$, 'invalid_invite', 'unknown code is rejected');
select lives_ok($$select public.claim_invite('GOOG', 'Gia')$$, 'valid code claims a profile');
select is((select username from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'), 'gia', 'username is stored lowercase');
select throws_ok($$select public.claim_invite('GOOG', 'gia2')$$, 'already_member', 'a member cannot claim twice');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select throws_ok($$select public.claim_invite('GOOG', 'gus')$$, 'invalid_invite', 'used-up code is rejected');

reset role;
select is((select uses from public.invite_codes where code = 'GOOG'), 1, 'claim counts one use');

select * from finish();
rollback;
