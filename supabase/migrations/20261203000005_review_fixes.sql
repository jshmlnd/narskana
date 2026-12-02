-- Plan 2 final-review fixes.

-- An admin-unlisted deck can't be copied into a fresh, publishable deck.
create or replace function public.import_deck(p_deck uuid) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_src public.decks;
  v_new uuid;
begin
  select * into v_src from public.decks
  where id = p_deck and not unlisted_by_admin and (visibility = 'public' or owner_id = auth.uid());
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

-- Avatars are a path inside the user's own folder of the avatars bucket, never an outside URL
-- (an outside image would let its host log every viewer's IP address).
alter table public.profiles add constraint avatar_own_file check (
  avatar_url is null or avatar_url ~ ('^' || id::text || '/avatar-[0-9]+\.(png|jpg|webp)$')
);
