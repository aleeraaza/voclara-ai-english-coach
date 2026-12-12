-- Full-length mock, stage 2 (docs/PREMIUM_PLAN.md 5.7): Reading in a mock is three
-- passages (20 minutes each, 40 questions), marked together: the Reading band is
-- raw_to_band(all correct, all questions), as in the real test. New mocks are format 3;
-- format 2 mocks keep one passage. update_mock() is replaced; the rest is unchanged.

alter table public.mock_sessions alter column format set default 3;

create or replace function public.update_mock(p_mock uuid)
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
    r_parts int;
    r_correct int;
    r_total int;
begin
    select * into m from public.mock_sessions where id = p_mock for update;
    if not found then
        return;
    end if;
    -- Listening and speaking (and reading before format 3): the latest attempt of each.
    select jsonb_object_agg(module, overall_band) into bands from (
        select distinct on (a.module) a.module, a.overall_band from public.user_attempts a
        where a.mock_id = p_mock and a.module <> 'writing' and a.overall_band is not null
          and (m.format < 3 or a.module <> 'reading')
        order by a.module, a.created_at desc) x;
    bands := coalesce(bands, '{}'::jsonb);
    -- Format 3: Reading is three passages, marked together out of 40 like the real test.
    if m.format >= 3 then
        select count(*), coalesce(sum(c), 0), coalesce(sum(t), 0) into r_parts, r_correct, r_total from (
            select distinct on (a.test_id) (a.criteria_scores_json ->> 'correct')::int c, (a.criteria_scores_json ->> 'total')::int t
            from public.user_attempts a
            where a.mock_id = p_mock and a.module = 'reading'
            order by a.test_id, a.created_at desc) x;
        if r_parts >= 3 then
            bands := bands || jsonb_build_object('reading', public.raw_to_band(r_correct, r_total, 'reading'));
        end if;
    end if;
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
