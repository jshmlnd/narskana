-- Plan 2: public/private guards, import, counts.

alter table public.decks
  add column unlisted_by_admin boolean not null default false,
  add column imported_from uuid references public.decks(id) on delete set null,
  add constraint public_only_when_listed check (visibility = 'private' or (not draft and not unlisted_by_admin));

-- Owners may edit only these deck columns; owner_id, source, unlisted_by_admin stay server-controlled.
revoke update on public.decks from authenticated, anon;
grant update (title, description, subject, visibility, draft) on public.decks to authenticated;

alter table public.profiles
  add constraint display_name_len check (char_length(display_name) <= 50),
  add constraint bio_len check (char_length(bio) <= 280);

-- Card totals per deck; security_invoker so RLS hides private decks' counts.
create view public.deck_card_counts with (security_invoker = true) as
  select deck_id,
         count(*)::int as card_count,
         (count(*) filter (where answer_status = 'confirmed'))::int as confirmed_count
  from public.cards
  group by deck_id;
grant select on public.deck_card_counts to authenticated;

-- Copies a deck the caller can read (public, or their own) into a new private deck they own.
create function public.import_deck(p_deck uuid) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_src public.decks;
  v_new uuid;
begin
  select * into v_src from public.decks where id = p_deck and (visibility = 'public' or owner_id = auth.uid());
  if v_src.id is null then raise exception 'not_found'; end if;

  insert into public.decks (owner_id, title, description, subject, source, source_filename, imported_from)
  values (auth.uid(), v_src.title, v_src.description, v_src.subject, 'import', v_src.source_filename, p_deck)
  returning id into v_new;

  create temp table _sit_map (old_id uuid primary key, new_id uuid not null) on commit drop;
  insert into _sit_map (old_id, new_id) select id, gen_random_uuid() from public.situations where deck_id = p_deck;
  insert into public.situations (id, deck_id, text)
    select m.new_id, v_new, s.text from public.situations s join _sit_map m on m.old_id = s.id;

  insert into public.cards (deck_id, position, type, situation_id, source_number, stem, choices, correct_index,
                            front, back, rationale, answer_status, rationale_stale)
    select v_new, c.position, c.type, m.new_id, c.source_number, c.stem, c.choices, c.correct_index,
           c.front, c.back, c.rationale, c.answer_status, c.rationale_stale
    from public.cards c left join _sit_map m on m.old_id = c.situation_id
    where c.deck_id = p_deck;

  drop table _sit_map;
  return v_new;
end $$;
