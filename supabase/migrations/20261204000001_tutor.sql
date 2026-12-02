-- Plan 3: AI tutor conversations, private to each user. Written only by the tutor Edge Function (service role).
create table public.tutor_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  deck_id uuid not null references public.decks(id) on delete cascade,
  card_id uuid references public.cards(id) on delete set null,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 4000),
  created_at timestamptz not null default now()
);
create index tutor_messages_user_deck_idx on public.tutor_messages(user_id, deck_id, created_at);
alter table public.tutor_messages enable row level security;
create policy tutor_messages_read_own on public.tutor_messages for select to authenticated using (user_id = auth.uid());
