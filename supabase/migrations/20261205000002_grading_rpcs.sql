-- Helpers the grading Edge Functions call with the service role. The app can't call
-- them: execute is revoked from public, anon and authenticated.

-- Takes one AI credit before grading. Pro users have unlimited writing grading
-- (PRD paywall), but speaking is always metered. Returns false when none are left.
create function public.consume_ai_credit(p_user uuid, p_kind text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    ok boolean;
begin
    if p_kind = 'writing' then
        -- Pro users don't spend writing credits.
        select true into ok from public.users where id = p_user and plan_status = 'pro';
        if ok is null then
            update public.users
                set writing_credits = writing_credits - 1
                where id = p_user and writing_credits > 0
                returning true into ok;
        end if;
    elsif p_kind = 'speaking' then
        update public.users
            set speaking_credits = speaking_credits - 1
            where id = p_user and speaking_credits > 0
            returning true into ok;
    else
        raise exception 'unknown credit kind %', p_kind;
    end if;
    return coalesce(ok, false);
end;
$$;

-- Gives a credit back when grading fails after it was taken.
create function public.refund_ai_credit(p_user uuid, p_kind text)
returns void
language sql
security definer
set search_path = ''
as $$
    update public.users
        set writing_credits = writing_credits + case when p_kind = 'writing' and plan_status <> 'pro' then 1 else 0 end,
            speaking_credits = speaking_credits + case when p_kind = 'speaking' then 1 else 0 end
        where id = p_user;
$$;

-- Adds one attempt (and optionally a mistake) to a weakness tag (PRD 5.3).
create function public.record_weakness(p_user uuid, p_module text, p_tag text, p_attempts int, p_mistakes int)
returns void
language sql
security definer
set search_path = ''
as $$
    insert into public.weakness_tracker (user_id, module, skill_tag, total_attempts, mistake_count)
    values (p_user, p_module, p_tag, p_attempts, p_mistakes)
    on conflict (user_id, skill_tag) do update
        set total_attempts = public.weakness_tracker.total_attempts + excluded.total_attempts,
            mistake_count = public.weakness_tracker.mistake_count + excluded.mistake_count,
            updated_at = now();
$$;

revoke execute on function public.consume_ai_credit(uuid, text) from public, anon, authenticated;
revoke execute on function public.refund_ai_credit(uuid, text) from public, anon, authenticated;
revoke execute on function public.record_weakness(uuid, text, text, int, int) from public, anon, authenticated;
grant execute on function public.consume_ai_credit(uuid, text) to service_role;
grant execute on function public.refund_ai_credit(uuid, text) to service_role;
grant execute on function public.record_weakness(uuid, text, text, int, int) to service_role;
