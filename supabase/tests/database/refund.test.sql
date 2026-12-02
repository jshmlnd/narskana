begin;
select plan(3);

insert into public.invite_codes (code, max_uses) values ('RU', 10);
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000601', 'ru@t.dev', '{"invite_code":"RU","username":"refund_u"}');

select public.consume_usage('00000000-0000-0000-0000-000000000601', 'tutor', '2026-12-02', 10, 2);
select public.refund_usage('00000000-0000-0000-0000-000000000601', 'tutor', '2026-12-02', 1);
select is((select tutor_messages from public.usage_daily where user_id = '00000000-0000-0000-0000-000000000601'), 1, 'refund gives one back');
select public.refund_usage('00000000-0000-0000-0000-000000000601', 'tutor', '2026-12-02', 5);
select is((select tutor_messages from public.usage_daily where user_id = '00000000-0000-0000-0000-000000000601'), 0, 'never below zero');

set local role authenticated;
select throws_ok($$select public.refund_usage('00000000-0000-0000-0000-000000000601', 'tutor', '2026-12-02', 1)$$, '42501', null, 'clients cannot refund');

select * from finish();
rollback;
