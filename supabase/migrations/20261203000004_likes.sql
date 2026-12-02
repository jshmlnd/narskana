-- Likes on public decks (Pulse Heart). One per person; owners don't like their own decks.
create table public.deck_likes (
  deck_id uuid not null references public.decks(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (deck_id, user_id)
);
alter table public.deck_likes enable row level security;
create policy deck_likes_read on public.deck_likes for select to authenticated using (public.can_read_deck(deck_id));
create policy deck_likes_insert on public.deck_likes for insert to authenticated with check (
  user_id = auth.uid()
  and exists (select 1 from public.decks d where d.id = deck_id and d.visibility = 'public' and d.owner_id <> auth.uid())
);
create policy deck_likes_delete_own on public.deck_likes for delete to authenticated using (user_id = auth.uid());

create view public.deck_like_counts with (security_invoker = true) as
  select deck_id, count(*)::int as like_count from public.deck_likes group by deck_id;
grant select on public.deck_like_counts to authenticated;
