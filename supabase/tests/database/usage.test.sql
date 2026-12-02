begin;
select plan(10);

insert into public.invite_codes (code, max_uses) values ('U', 10);
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000c1', 'u@t.dev', '{"invite_code":"U","username":"useru"}');

select is(public.consume_usage('00000000-0000-0000-0000-0000000000c1', 'generation', '2026-12-02', 5), 1, 'gen 1');
select is(public.consume_usage('00000000-0000-0000-0000-0000000000c1', 'generation', '2026-12-02', 5), 1, 'gen 2');
select is(public.consume_usage('00000000-0000-0000-0000-0000000000c1', 'generation', '2026-12-02', 5), 1, 'gen 3');
select is(public.consume_usage('00000000-0000-0000-0000-0000000000c1', 'generation', '2026-12-02', 5), 1, 'gen 4');
select is(public.consume_usage('00000000-0000-0000-0000-0000000000c1', 'generation', '2026-12-02', 5), 1, 'gen 5');
select is(public.consume_usage('00000000-0000-0000-0000-0000000000c1', 'generation', '2026-12-02', 5), 0, 'sixth generation refused');
select is(public.consume_usage('00000000-0000-0000-0000-0000000000c1', 'generation', '2026-12-03', 5), 1, 'next day starts fresh');
select is(public.consume_usage('00000000-0000-0000-0000-0000000000c1', 'rationale', '2026-12-02', 200, 150), 150, 'partial grant fits');
select is(public.consume_usage('00000000-0000-0000-0000-0000000000c1', 'rationale', '2026-12-02', 200, 100), 50, 'only remaining granted');

set local role authenticated;
select throws_ok(
  $$select public.consume_usage('00000000-0000-0000-0000-0000000000c1', 'generation', '2026-12-02', null)$$,
  '42501', null, 'clients cannot call consume_usage');

select * from finish();
rollback;
