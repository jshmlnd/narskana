-- NarsKaNa core schema (Plan 1, Task 2)
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text,
  avatar_url text,
  bio text,
  plan text not null default 'free' check (plan in ('free', 'paid')),
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create table public.invite_codes (
  code text primary key,
  max_uses int not null default 1 check (max_uses > 0),
  uses int not null default 0,
  disabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  description text,
  subject text,
  visibility text not null default 'private' check (visibility in ('public', 'private')),
  source text not null check (source in ('upload', 'manual', 'import')),
  source_filename text,
  draft boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index decks_owner_idx on public.decks(owner_id);

create table public.situations (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.decks(id) on delete cascade,
  text text not null,
  text_hash text generated always as (md5(lower(regexp_replace(trim(text), '\s+', ' ', 'g')))) stored,
  unique (deck_id, text_hash)
);

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.decks(id) on delete cascade,
  position int not null,
  type text not null check (type in ('mcq', 'basic')),
  situation_id uuid references public.situations(id) on delete set null,
  source_number int,
  stem text,
  choices text[],
  correct_index int,
  front text,
  back text,
  rationale text not null default '',
  answer_status text not null check (answer_status in ('suggested', 'confirmed')),
  rationale_stale boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint mcq_shape check (
    type <> 'mcq' or (
      stem is not null
      and array_length(choices, 1) between 2 and 6
      and correct_index between 0 and array_length(choices, 1) - 1
    )
  ),
  constraint basic_shape check (type <> 'basic' or (front is not null and back is not null))
);
create index cards_deck_idx on public.cards(deck_id, position);
-- Plain (not partial) so PostgREST upsert(onConflict) can target it; NULL numbers never conflict.
alter table public.cards add constraint cards_deck_source_number_uq unique (deck_id, source_number);

-- updated_at
create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger decks_touch before update on public.decks for each row execute function public.touch_updated_at();
create trigger cards_touch before update on public.cards for each row execute function public.touch_updated_at();

-- Invite-only sign-up: runs inside the auth.users insert, so a bad code aborts sign-up.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_code text := new.raw_user_meta_data->>'invite_code';
  v_row public.invite_codes;
begin
  select * into v_row from public.invite_codes where code = v_code for update;
  if v_row.code is null or v_row.disabled or v_row.uses >= v_row.max_uses then
    raise exception 'invalid_invite';
  end if;
  update public.invite_codes set uses = uses + 1 where code = v_code;
  insert into public.profiles (id, username) values (new.id, lower(new.raw_user_meta_data->>'username'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- RLS
alter table public.profiles enable row level security;
alter table public.invite_codes enable row level security;
alter table public.decks enable row level security;
alter table public.situations enable row level security;
alter table public.cards enable row level security;

create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated, anon;
grant update (username, display_name, avatar_url, bio) on public.profiles to authenticated;

create function public.can_read_deck(p_deck uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.decks d where d.id = p_deck and (d.owner_id = auth.uid() or d.visibility = 'public'));
$$;
create function public.owns_deck(p_deck uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.decks d where d.id = p_deck and d.owner_id = auth.uid());
$$;

create policy decks_read on public.decks for select to authenticated using (owner_id = auth.uid() or visibility = 'public');
create policy decks_insert on public.decks for insert to authenticated with check (owner_id = auth.uid());
create policy decks_update on public.decks for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy decks_delete on public.decks for delete to authenticated using (owner_id = auth.uid());

create policy situations_read on public.situations for select to authenticated using (public.can_read_deck(deck_id));
create policy situations_write on public.situations for all to authenticated using (public.owns_deck(deck_id)) with check (public.owns_deck(deck_id));

create policy cards_read on public.cards for select to authenticated using (public.can_read_deck(deck_id));
create policy cards_insert on public.cards for insert to authenticated with check (public.owns_deck(deck_id));
create policy cards_update on public.cards for update to authenticated using (public.owns_deck(deck_id)) with check (public.owns_deck(deck_id));
create policy cards_delete on public.cards for delete to authenticated using (public.owns_deck(deck_id));

-- Daily usage limits (Plan 1, Task 3). Only Edge Functions (service_role) may consume.
create table public.usage_daily (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  generations int not null default 0,
  tutor_messages int not null default 0,
  rationale_rewrites int not null default 0,
  primary key (user_id, day)
);
alter table public.usage_daily enable row level security;
create policy usage_read_own on public.usage_daily for select to authenticated using (user_id = auth.uid());

-- Returns how much of p_amount was granted (0..p_amount). p_limit null = unlimited.
create function public.consume_usage(p_user uuid, p_kind text, p_day date, p_limit int, p_amount int default 1)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_col text := case p_kind when 'generation' then 'generations' when 'tutor' then 'tutor_messages'
                            when 'rationale' then 'rationale_rewrites' end;
  v_used int;
  v_granted int;
begin
  if v_col is null then raise exception 'unknown usage kind %', p_kind; end if;
  insert into public.usage_daily (user_id, day) values (p_user, p_day) on conflict do nothing;
  execute format('select %I from public.usage_daily where user_id = $1 and day = $2 for update', v_col)
    into v_used using p_user, p_day;
  v_granted := case when p_limit is null then p_amount else least(p_amount, greatest(p_limit - v_used, 0)) end;
  execute format('update public.usage_daily set %1$I = %1$I + $1 where user_id = $2 and day = $3', v_col)
    using v_granted, p_user, p_day;
  return v_granted;
end $$;
revoke execute on function public.consume_usage(uuid, text, date, int, int) from public, anon, authenticated;
grant execute on function public.consume_usage(uuid, text, date, int, int) to service_role;

-- AI generations (Plan 1, Task 6). One row per upload; caps chunk calls so one daily
-- generation can't be stretched into unlimited Groq calls.
create table public.generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  deck_id uuid not null references public.decks(id) on delete cascade,
  chunk_calls int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.generations enable row level security;
create policy generations_read_own on public.generations for select to authenticated using (user_id = auth.uid());

create function public.claim_chunk_call(p_generation uuid, p_user uuid, p_cap int default 40)
returns boolean language sql security definer set search_path = public as $$
  with u as (
    update public.generations set chunk_calls = chunk_calls + 1
    where id = p_generation and user_id = p_user and chunk_calls < p_cap
    returning 1
  )
  select exists (select 1 from u);
$$;
revoke execute on function public.claim_chunk_call(uuid, uuid, int) from public, anon, authenticated;
grant execute on function public.claim_chunk_call(uuid, uuid, int) to service_role;

-- Edge Function helper: upsert situations, returning ids for both new and existing rows.
create function public.upsert_situations(p_deck uuid, p_texts text[])
returns table (text text, id uuid) language plpgsql security definer set search_path = public as $$
begin
  insert into public.situations (deck_id, text)
  select p_deck, t from unnest(p_texts) t
  on conflict (deck_id, text_hash) do nothing;
  return query
    select t, s.id from unnest(p_texts) t
    join public.situations s on s.deck_id = p_deck
      and s.text_hash = md5(lower(regexp_replace(trim(t), '\s+', ' ', 'g')));
end $$;
revoke execute on function public.upsert_situations(uuid, text[]) from public, anon, authenticated;
grant execute on function public.upsert_situations(uuid, text[]) to service_role;

-- A Groq rate-limit reply did no work, so it gives its chunk call back.
create function public.release_chunk_call(p_generation uuid)
returns void language sql security definer set search_path = public as $$
  update public.generations set chunk_calls = greatest(chunk_calls - 1, 0) where id = p_generation;
$$;
revoke execute on function public.release_chunk_call(uuid) from public, anon, authenticated;
grant execute on function public.release_chunk_call(uuid) to service_role;
