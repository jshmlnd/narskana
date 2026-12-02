begin;
select plan(18);

insert into public.invite_codes (code, max_uses) values ('A', 10);
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000101', 'o@t.dev', '{"invite_code":"A","username":"owner_o"}'),
  ('00000000-0000-0000-0000-000000000102', 'r@t.dev', '{"invite_code":"A","username":"reporter_r"}'),
  ('00000000-0000-0000-0000-000000000103', 'm@t.dev', '{"invite_code":"A","username":"admin_m"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000103';
insert into public.decks (id, owner_id, title, source, visibility) values
  ('70000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', 'Shared', 'upload', 'public'),
  ('70000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000101', 'Mine', 'manual', 'private');

set local role authenticated;

-- reporter R
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000102","role":"authenticated"}';
select lives_ok($$insert into public.reports (deck_id, reason, note) values ('70000000-0000-0000-0000-000000000001', 'copyright', 'Toprank material')$$, 'R reports a public deck');
select throws_ok($$insert into public.reports (deck_id, reason) values ('70000000-0000-0000-0000-000000000001', 'other')$$, '23505', null, 'one open report per user per deck');
select throws_ok($$insert into public.reports (deck_id, reason) values ('70000000-0000-0000-0000-000000000002', 'other')$$, '42501', null, 'cannot report a private deck');
select is((select count(*)::int from public.reports), 1, 'R sees own report');
select throws_ok($$select * from public.admin_list_reports()$$, 'forbidden', 'non-admin cannot list reports');
select throws_ok($$select public.admin_resolve_report((select id from public.reports limit 1), 'unlist')$$, 'forbidden', 'non-admin cannot resolve');
select throws_ok($$insert into public.invite_codes (code, max_uses) values ('HACK', 999)$$, '42501', null, 'non-admin cannot create invite codes');
select is((select count(*)::int from public.invite_codes), 0, 'non-admin cannot read invite codes');

-- owner O
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000101","role":"authenticated"}';
select is((select count(*)::int from public.reports), 0, 'owner does not see reports');
select throws_ok($$insert into public.reports (deck_id, reason) values ('70000000-0000-0000-0000-000000000001', 'other')$$, '42501', null, 'cannot report own deck');

-- admin M
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000103","role":"authenticated"}';
select results_eq($$select deck_title, deck_owner, reporter, reason, status from public.admin_list_reports() where deck_id = '70000000-0000-0000-0000-000000000001'$$,
  $$values ('Shared'::text, 'owner_o'::text, 'reporter_r'::text, 'copyright'::text, 'open'::text)$$, 'admin sees the report with names');
select lives_ok($$insert into public.invite_codes (code, max_uses) values ('CLASS', 10)$$, 'admin creates a code');
select lives_ok($$update public.invite_codes set disabled = true where code = 'CLASS'$$, 'admin disables a code');
select lives_ok($$select public.admin_resolve_report((select id from public.admin_list_reports() where deck_id = '70000000-0000-0000-0000-000000000001' limit 1), 'unlist')$$, 'admin unlists');
select is((select status from public.admin_list_reports() where deck_id = '70000000-0000-0000-0000-000000000001' limit 1), 'actioned', 'open reports on the deck are actioned');

-- owner cannot republish until admin clears
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000101","role":"authenticated"}';
select results_eq($$select visibility, unlisted_by_admin from public.decks where id = '70000000-0000-0000-0000-000000000001'$$,
  $$values ('private'::text, true)$$, 'deck is private and unlisted');
select throws_ok($$update public.decks set visibility = 'public' where id = '70000000-0000-0000-0000-000000000001'$$, '23514', null, 'unlisted deck stays private');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000103","role":"authenticated"}';
select public.admin_clear_unlist('70000000-0000-0000-0000-000000000001');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000101","role":"authenticated"}';
select lives_ok($$update public.decks set visibility = 'public' where id = '70000000-0000-0000-0000-000000000001'$$, 'owner can republish after admin allows');

select * from finish();
rollback;
