-- Gives back daily usage when the AI call it paid for failed (never below zero). Service role only.
create function public.refund_usage(p_user uuid, p_kind text, p_day date, p_amount int default 1)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_col text := case p_kind when 'generation' then 'generations' when 'tutor' then 'tutor_messages'
                            when 'rationale' then 'rationale_rewrites' end;
begin
  if v_col is null then raise exception 'unknown usage kind %', p_kind; end if;
  execute format('update public.usage_daily set %1$I = greatest(%1$I - $1, 0) where user_id = $2 and day = $3', v_col)
    using p_amount, p_user, p_day;
end $$;
revoke execute on function public.refund_usage(uuid, text, date, int) from public, anon, authenticated;
grant execute on function public.refund_usage(uuid, text, date, int) to service_role;
