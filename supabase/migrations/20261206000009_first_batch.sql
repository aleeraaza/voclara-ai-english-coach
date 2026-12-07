-- First batch after the app review (December 2026):
--   1. Quick check per skill: finish_placement() also returns Listening and Reading bands,
--      and evaluate-placement adds Writing and Speaking from one short AI-graded sample.
--      That sample is free once per account, guests included (claim/release below).
--   2. Streak freezes: missed days are covered by freezes; every 7th streak day earns one.
--   3. Weekly goal (days a week) that the student sets, with week_activity() for Home.
--   4. Referrals: each student has a code; a friend with a saved account redeems it once
--      and both get one speaking credit.

alter table public.users
    add column placement_skills jsonb not null default '{}'::jsonb,
    add column placement_ai_at timestamptz,
    add column streak_freezes int not null default 0 check (streak_freezes between 0 and 2),
    add column last_freeze_used_on date,
    add column weekly_goal_days int not null default 5 check (weekly_goal_days between 3 and 7),
    add column referral_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
    add column referred_by uuid references public.users (id) on delete set null;

-- The student sets their own weekly goal; everything else above is written by the server.
grant update (weekly_goal_days) on public.users to authenticated;

------------------------------------------------------------------------------------------
-- 1. QUICK CHECK PER SKILL
------------------------------------------------------------------------------------------
-- Band for one group of placement items: the staircase estimate over all of that group's
-- answers, or null when the group has fewer than 2 answers.
create function public.placement_skill_band(p_user uuid, p_kinds text[])
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
    select case when count(*) < 2 then null else
        round(greatest(4.0, least(8.5, floor((3.5 + avg(a.level + case when a.correct then 0.5 else -0.5 end)) * 2) / 2)), 1)
    end
    from public.placement_answers a join public.placement_items i on i.id = a.item_id
    where a.user_id = p_user and i.kind = any (p_kinds);
$$;
revoke execute on function public.placement_skill_band(uuid, text[]) from public, anon, authenticated;

create or replace function public.finish_placement()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    answered int;
    right_count int;
    estimate numeric;
    band_low numeric;
    first_time boolean;
    weak text[];
    listening numeric;
    reading numeric;
    skills jsonb;
    r record;
begin
    if uid is null then
        raise exception 'not signed in';
    end if;
    select count(*), count(*) filter (where correct) into answered, right_count
        from public.placement_answers where user_id = uid;
    if answered < 5 then
        raise exception 'answer at least 5 questions first';
    end if;

    select avg(level + case when correct then 0.5 else -0.5 end) into estimate from (
        select level, correct from public.placement_answers
        where user_id = uid order by position desc limit 6) last_six;
    band_low := round(greatest(4.0, least(8.5, floor((3.5 + estimate) * 2) / 2)), 1);

    -- Listening from the listening items; Reading from reading, vocabulary and grammar.
    listening := coalesce(public.placement_skill_band(uid, array['listening']), band_low);
    reading := coalesce(public.placement_skill_band(uid, array['reading', 'vocab', 'grammar']), band_low);

    select placement_completed_at is null into first_time from public.users where id = uid;
    update public.users set placement_band = band_low, placement_completed_at = now(),
        placement_skills = placement_skills || jsonb_build_object('listening', listening, 'reading', reading)
    where id = uid
    returning placement_skills into skills;

    if first_time then
        for r in
            select i.module, i.skill_tag, count(*) as tries, count(*) filter (where not a.correct) as wrong
            from public.placement_answers a join public.placement_items i on i.id = a.item_id
            where a.user_id = uid group by i.module, i.skill_tag
        loop
            perform public.record_weakness(uid, r.module, r.skill_tag, r.tries::int, r.wrong::int);
        end loop;
    end if;

    select coalesce(array_agg(skill_tag), '{}') into weak from (
        select i.skill_tag from public.placement_answers a join public.placement_items i on i.id = a.item_id
        where a.user_id = uid and not a.correct
        group by i.skill_tag order by count(*) desc, min(a.position) limit 2) w;

    return jsonb_build_object(
        'band_low', band_low, 'band_high', least(9.0, band_low + 0.5),
        'correct', right_count, 'total', answered, 'weak_tags', to_jsonb(weak), 'skills', skills);
end;
$$;

-- The one free AI sample. evaluate-placement claims it before calling the model (so two
-- requests can't both be graded), releases it if grading fails, and saves the bands after.
create function public.claim_placement_ai(p_user uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
    with claimed as (
        update public.users set placement_ai_at = now()
        where id = p_user and placement_ai_at is null
        returning 1)
    select exists (select 1 from claimed);
$$;

create function public.release_placement_ai(p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
    update public.users set placement_ai_at = null where id = p_user;
$$;

-- p_weak: [{ "module": "writing", "tag": "writing_grammar" }, ...]
create function public.save_placement_ai(p_user uuid, p_writing numeric, p_speaking numeric, p_weak jsonb, p_version text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    skills jsonb;
    w jsonb;
begin
    update public.users set placement_skills = placement_skills
        || jsonb_strip_nulls(jsonb_build_object('writing', p_writing, 'speaking', p_speaking, 'prompt_version', p_version))
    where id = p_user
    returning placement_skills into skills;
    for w in select * from jsonb_array_elements(coalesce(p_weak, '[]'::jsonb)) loop
        perform public.record_weakness(p_user, w ->> 'module', w ->> 'tag', 1, 1);
    end loop;
    return skills;
end;
$$;

revoke execute on function public.claim_placement_ai(uuid) from public, anon, authenticated;
revoke execute on function public.release_placement_ai(uuid) from public, anon, authenticated;
revoke execute on function public.save_placement_ai(uuid, numeric, numeric, jsonb, text) from public, anon, authenticated;
grant execute on function public.claim_placement_ai(uuid) to service_role;
grant execute on function public.release_placement_ai(uuid) to service_role;
grant execute on function public.save_placement_ai(uuid, numeric, numeric, jsonb, text) to service_role;

------------------------------------------------------------------------------------------
-- 2. STREAK FREEZES (replaces the streak part of the after-attempt trigger)
------------------------------------------------------------------------------------------
create or replace function public.after_attempt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    today date := public.user_today(new.user_id);
    u public.users;
    r public.daily_roadmap;
    done int;
    m public.mock_sessions;
    bands jsonb;
    missed int;
    new_streak int;
    used int := 0;
begin
    -- Streak: first attempt of the day extends it (or restarts it after a missed day).
    select * into u from public.users where id = new.user_id for update;
    -- Missed days are covered by streak freezes when the student holds enough of them
    -- (one per missed day); every 7th day of a streak earns a freeze, holding at most 2.
    if u.last_streak_date is distinct from today then
        missed := case when u.last_streak_date is null then null else today - u.last_streak_date - 1 end;
        if missed = 0 then
            new_streak := u.streak_count + 1;
        elsif missed > 0 and u.streak_count > 0 and missed <= u.streak_freezes then
            new_streak := u.streak_count + 1;
            used := missed;
        else
            new_streak := 1;
        end if;
        update public.users set
            streak_count = new_streak,
            longest_streak = greatest(u.longest_streak, new_streak),
            last_streak_date = today,
            streak_freezes = least(2, u.streak_freezes - used + case when new_streak % 7 = 0 then 1 else 0 end),
            last_freeze_used_on = case when used > 0 then today else u.last_freeze_used_on end
        where id = new.user_id;
    end if;

    -- Band check finished once all four diagnostic modules have an attempt.
    if new.context = 'diagnostic' and u.diagnostic_completed_at is null and (
        select count(distinct module) from public.user_attempts
        where user_id = new.user_id and context = 'diagnostic') = 4 then
        update public.users set diagnostic_completed_at = now() where id = new.user_id;
    end if;

    -- Tick today's roadmap task that matches this test.
    select * into r from public.daily_roadmap where user_id = new.user_id and roadmap_date = today for update;
    if found and new.test_id is not null then
        if r.task_1_json ->> 'test_id' = new.test_id::text then
            r.task_1_json := jsonb_set(r.task_1_json, '{done}', 'true');
        end if;
        if r.task_2_json ->> 'test_id' = new.test_id::text then
            r.task_2_json := jsonb_set(r.task_2_json, '{done}', 'true');
        end if;
        if r.task_3_json ->> 'test_id' = new.test_id::text then
            r.task_3_json := jsonb_set(r.task_3_json, '{done}', 'true');
        end if;
        done := (case when (r.task_1_json ->> 'done')::boolean then 1 else 0 end)
              + (case when (r.task_2_json ->> 'done')::boolean then 1 else 0 end)
              + (case when (r.task_3_json ->> 'done')::boolean then 1 else 0 end);
        update public.daily_roadmap set task_1_json = r.task_1_json, task_2_json = r.task_2_json,
            task_3_json = r.task_3_json, completed_count = done, is_completed = done = 3
        where id = r.id;
    end if;

    -- Mock: when all four modules are in, compute the overall band (PRD 10.3 rounding).
    if new.mock_id is not null then
        select * into m from public.mock_sessions where id = new.mock_id for update;
        select jsonb_object_agg(module, overall_band) into bands from (
            select distinct on (module) module, overall_band from public.user_attempts
            where mock_id = new.mock_id order by module, created_at desc) x;
        update public.mock_sessions set bands_json = coalesce(bands, '{}'::jsonb) where id = m.id;
        if (select count(*) from jsonb_object_keys(coalesce(bands, '{}'::jsonb))) = 4 then
            update public.mock_sessions set completed_at = now(),
                overall_band = public.official_band(array[
                    (bands ->> 'listening')::numeric, (bands ->> 'reading')::numeric,
                    (bands ->> 'writing')::numeric, (bands ->> 'speaking')::numeric])
            where id = m.id;
        end if;
    end if;
    return new;
end;
$$;

------------------------------------------------------------------------------------------
-- 3. WEEKLY GOAL
------------------------------------------------------------------------------------------
-- Days practised this week (Monday first, in the student's time zone) and their goal.
create function public.week_activity()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    today date;
    week_start date;
    tz text;
    days date[];
    goal int;
begin
    if uid is null then
        raise exception 'not signed in';
    end if;
    today := public.user_today(uid);
    week_start := today - (extract(isodow from today)::int - 1);
    select coalesce(timezone, 'Asia/Karachi'), weekly_goal_days into tz, goal from public.users where id = uid;
    select coalesce(array_agg(distinct d order by d), '{}') into days from (
        select (created_at at time zone tz)::date as d from public.user_attempts
        where user_id = uid and created_at >= (week_start::timestamp at time zone tz)) x;
    return jsonb_build_object('days', cardinality(days), 'goal', goal, 'dates', to_jsonb(days), 'week_start', week_start);
end;
$$;
revoke execute on function public.week_activity() from public, anon;
grant execute on function public.week_activity() to authenticated;

------------------------------------------------------------------------------------------
-- 4. REFERRALS
------------------------------------------------------------------------------------------
-- A student with a saved account enters a friend's code once, within 14 days of joining.
-- Both get one speaking credit. A code pays its owner for at most 20 friends.
create function public.redeem_referral(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    me public.users;
    friend public.users;
begin
    if uid is null then
        raise exception 'not signed in';
    end if;
    if public.is_guest() then
        raise exception 'account_required' using errcode = '42501';
    end if;
    select * into me from public.users where id = uid for update;
    if me.referred_by is not null then
        raise exception 'already_redeemed';
    end if;
    if me.created_at < now() - interval '14 days' then
        raise exception 'too_late';
    end if;
    select * into friend from public.users where referral_code = upper(trim(p_code));
    if not found then
        raise exception 'invalid_code';
    end if;
    if friend.id = uid then
        raise exception 'own_code';
    end if;
    update public.users set referred_by = friend.id, speaking_credits = speaking_credits + 1 where id = uid;
    if (select count(*) from public.users where referred_by = friend.id) <= 20 then
        update public.users set speaking_credits = speaking_credits + 1 where id = friend.id;
    end if;
    return jsonb_build_object('ok', true);
end;
$$;
revoke execute on function public.redeem_referral(text) from public, anon;
grant execute on function public.redeem_referral(text) to authenticated;
