-- Full-length mock, stage 1 (docs/PREMIUM_PLAN.md 5.7): Writing in a mock is Task 1 and
-- Task 2, as in the real test, and the Writing band counts Task 2 twice:
-- official_band([task1, task2, task2]) (the same half-band rounding as everywhere else).
-- Mocks started before this change (format 1) keep the old rule: Task 2 alone.
-- The mock block of after_attempt moves into update_mock(); the rest of after_attempt is
-- copied unchanged from 20261206000009_first_batch.sql.

alter table public.mock_sessions add column format smallint not null default 1;
alter table public.mock_sessions alter column format set default 2;

-- Recomputes a mock's bands from its attempts and completes it when every part is in.
create function public.update_mock(p_mock uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    m public.mock_sessions;
    bands jsonb;
    t1 numeric;
    t2 numeric;
begin
    select * into m from public.mock_sessions where id = p_mock for update;
    if not found then
        return;
    end if;
    -- Listening, reading and speaking: the latest attempt of each.
    select jsonb_object_agg(module, overall_band) into bands from (
        select distinct on (a.module) a.module, a.overall_band from public.user_attempts a
        where a.mock_id = p_mock and a.module <> 'writing' and a.overall_band is not null
        order by a.module, a.created_at desc) x;
    bands := coalesce(bands, '{}'::jsonb);
    -- Writing: the latest Task 1 and Task 2 (tests are tagged task1 / task2).
    select a.overall_band into t1 from public.user_attempts a join public.tests_bank t on t.id = a.test_id
        where a.mock_id = p_mock and a.module = 'writing' and 'task1' = any (t.skill_tags) and a.overall_band is not null
        order by a.created_at desc limit 1;
    select a.overall_band into t2 from public.user_attempts a join public.tests_bank t on t.id = a.test_id
        where a.mock_id = p_mock and a.module = 'writing' and not ('task1' = any (t.skill_tags)) and a.overall_band is not null
        order by a.created_at desc limit 1;
    if m.format >= 2 then
        if t1 is not null and t2 is not null then
            bands := bands || jsonb_build_object('writing', public.official_band(array[t1, t2, t2]));
        end if;
        -- The parts done so far, for the app's checklist before the Writing band exists.
        bands := bands || jsonb_strip_nulls(jsonb_build_object('writing_task1', t1, 'writing_task2', t2));
    elsif t2 is not null then
        bands := bands || jsonb_build_object('writing', t2);
    end if;
    update public.mock_sessions set bands_json = bands where id = m.id;
    if m.completed_at is null and bands ?& array['listening', 'reading', 'writing', 'speaking'] then
        update public.mock_sessions set completed_at = now(),
            overall_band = public.official_band(array[
                (bands ->> 'listening')::numeric, (bands ->> 'reading')::numeric,
                (bands ->> 'writing')::numeric, (bands ->> 'speaking')::numeric])
        where id = m.id;
    end if;
end;
$$;
revoke execute on function public.update_mock(uuid) from public, anon, authenticated;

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

    -- Mock: progress and, once every part is in, the overall band (update_mock below).
    if new.mock_id is not null then
        perform public.update_mock(new.mock_id);
    end if;
    return new;
end;
$$;
