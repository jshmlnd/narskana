-- New hosted projects no longer grant public tables to the API roles by default; the local stack still does.
-- Restore the old default explicitly. Row-level security (on for every table) still decides which rows.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on
  public.profiles, public.invite_codes, public.decks, public.cards, public.situations,
  public.review_states, public.review_logs, public.generations, public.usage_daily,
  public.tutor_messages, public.reports, public.deck_likes
  to authenticated, service_role;
grant select on public.deck_card_counts, public.deck_like_counts to authenticated, service_role;

-- Keep the column limits from earlier migrations: users may only edit these fields.
revoke update on public.profiles, public.decks from authenticated;
grant update (username, display_name, avatar_url, bio) on public.profiles to authenticated;
grant update (title, description, subject, visibility, draft) on public.decks to authenticated;

alter default privileges in schema public grant select, insert, update, delete on tables to authenticated, service_role;
