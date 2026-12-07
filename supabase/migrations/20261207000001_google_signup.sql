-- Google (and any OAuth) sign-up can't carry an invite code, so those accounts are created without a profile.
-- Every table references profiles, so a profile-less account can't write anything until it claims an invite.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_code text := new.raw_user_meta_data->>'invite_code';
  v_row public.invite_codes;
begin
  if coalesce(new.raw_app_meta_data->>'provider', 'email') <> 'email' then
    return new;
  end if;
  select * into v_row from public.invite_codes where code = v_code for update;
  if v_row.code is null or v_row.disabled or v_row.uses >= v_row.max_uses then
    raise exception 'invalid_invite';
  end if;
  update public.invite_codes set uses = uses + 1 where code = v_code;
  insert into public.profiles (id, username) values (new.id, lower(new.raw_user_meta_data->>'username'));
  return new;
end $$;

-- Finish an OAuth sign-up: same invite rules as email sign-up, then create the caller's profile.
create function public.claim_invite(p_code text, p_username text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_row public.invite_codes;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from public.profiles where id = v_uid) then raise exception 'already_member'; end if;
  select * into v_row from public.invite_codes where code = p_code for update;
  if v_row.code is null or v_row.disabled or v_row.uses >= v_row.max_uses then
    raise exception 'invalid_invite';
  end if;
  begin
    insert into public.profiles (id, username) values (v_uid, lower(p_username));
  exception when unique_violation then
    raise exception 'username_taken';
  end;
  update public.invite_codes set uses = uses + 1 where code = p_code;
end $$;

revoke all on function public.claim_invite(text, text) from public, anon;
grant execute on function public.claim_invite(text, text) to authenticated;
