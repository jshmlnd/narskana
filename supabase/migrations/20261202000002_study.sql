-- Spaced repetition (Plan 1, Task 8). State is per user per card.
create table public.review_states (
  user_id uuid not null references public.profiles(id) on delete cascade,
  card_id uuid not null references public.cards(id) on delete cascade,
  state jsonb not null,
  due timestamptz not null,
  primary key (user_id, card_id)
);
create index review_states_due_idx on public.review_states(user_id, due);

create table public.review_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  card_id uuid not null references public.cards(id) on delete cascade,
  rating smallint not null check (rating between 1 and 4),
  source text not null check (source in ('flashcards', 'quiz')),
  reviewed_at timestamptz not null default now()
);
create index review_logs_user_card_idx on public.review_logs(user_id, card_id, reviewed_at desc);

alter table public.review_states enable row level security;
alter table public.review_logs enable row level security;

create policy review_states_own on public.review_states for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.cards c where c.id = card_id and public.can_read_deck(c.deck_id)));
create policy review_logs_read_own on public.review_logs for select to authenticated using (user_id = auth.uid());
create policy review_logs_insert_own on public.review_logs for insert to authenticated with check (user_id = auth.uid());

-- Due and never-seen counts per deck for the caller: decks they own or have studied.
create function public.due_counts(p_now timestamptz)
returns table (deck_id uuid, due int, new int) language sql stable security invoker set search_path = public as $$
  with mine as (
    select d.id from public.decks d where d.owner_id = auth.uid() and not d.draft
    union
    select c.deck_id from public.review_states rs join public.cards c on c.id = rs.card_id where rs.user_id = auth.uid()
  )
  select m.id,
    (select count(*)::int from public.review_states rs join public.cards c on c.id = rs.card_id
       where rs.user_id = auth.uid() and c.deck_id = m.id and rs.due <= p_now),
    (select count(*)::int from public.cards c
       where c.deck_id = m.id and not exists (
         select 1 from public.review_states rs where rs.user_id = auth.uid() and rs.card_id = c.id))
  from mine m;
$$;
