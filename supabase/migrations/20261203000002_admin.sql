-- Plan 2: reports and admin tools. Admin = profiles.role 'admin' (set only via SQL).

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.decks(id) on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('copyright', 'wrong_answers', 'inappropriate', 'other')),
  note text check (char_length(note) <= 500),
  status text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  created_at timestamptz not null default now()
);
create unique index reports_one_open_per_user on public.reports(deck_id, reporter_id) where status = 'open';
alter table public.reports enable row level security;
create policy reports_insert on public.reports for insert to authenticated with check (
  reporter_id = auth.uid()
  and exists (select 1 from public.decks d where d.id = deck_id and d.visibility = 'public' and d.owner_id <> auth.uid())
);
create policy reports_read_own on public.reports for select to authenticated using (reporter_id = auth.uid());

create policy invite_codes_admin_read on public.invite_codes for select to authenticated using (public.is_admin());
create policy invite_codes_admin_insert on public.invite_codes for insert to authenticated with check (public.is_admin());
create policy invite_codes_admin_update on public.invite_codes for update to authenticated using (public.is_admin()) with check (public.is_admin());

create function public.admin_list_reports()
returns table (id uuid, deck_id uuid, deck_title text, deck_owner text, reporter text, reason text, note text,
               status text, created_at timestamptz, deck_unlisted boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query
    select r.id, r.deck_id, d.title, o.username, rp.username, r.reason, r.note, r.status, r.created_at, d.unlisted_by_admin
    from public.reports r
    join public.decks d on d.id = r.deck_id
    join public.profiles o on o.id = d.owner_id
    join public.profiles rp on rp.id = r.reporter_id
    order by (r.status = 'open') desc, r.created_at desc;
end $$;

create function public.admin_resolve_report(p_report uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare v_deck uuid;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select deck_id into v_deck from public.reports where id = p_report;
  if v_deck is null then raise exception 'not_found'; end if;
  if p_action = 'dismiss' then
    update public.reports set status = 'dismissed' where id = p_report;
  elsif p_action = 'unlist' then
    update public.decks set visibility = 'private', unlisted_by_admin = true where id = v_deck;
    update public.reports set status = 'actioned' where deck_id = v_deck and status = 'open';
  else
    raise exception 'bad_action';
  end if;
end $$;

create function public.admin_clear_unlist(p_deck uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.decks set unlisted_by_admin = false where id = p_deck;
end $$;

revoke execute on function public.admin_list_reports(), public.admin_resolve_report(uuid, text), public.admin_clear_unlist(uuid) from public, anon;
grant execute on function public.admin_list_reports(), public.admin_resolve_report(uuid, text), public.admin_clear_unlist(uuid) to authenticated;
