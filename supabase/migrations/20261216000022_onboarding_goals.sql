-- Onboarding rebuild (docs/ONBOARDING_PLAN.md): the answers now change the plan.
--
--   1. New goal columns the app may write: why they're taking IELTS, their last official
--      scores (self-reported, never counted as a band), a minimum band needed in each
--      skill, and how each skill feels (weak / ok / strong).
--   2. skill_gap_order(): skills with no measured band are ordered by the last official
--      score, then by how they feel, so the study plan and the first daily tasks start
--      from the student's weak skill before the band check has measured anything.
--   3. build_roadmap_task():
--        - with no weak spot recorded anywhere, the drill comes from the skill furthest
--          from the target (skill_gap_order) instead of at random;
--        - outside a skills week, the practice task alternates the two furthest skills
--          instead of always Writing/Speaking;
--        - students who chose 20 minutes a day get practice of 15 minutes or less when one
--          of those skills has it (a preference: otherwise the usual pick).

alter table public.users
    add column purpose text check (purpose in ('study', 'work', 'migration', 'general')),
    add column prev_scores jsonb,
    add column skill_minimum numeric(2, 1) check (skill_minimum between 4.0 and 9.0),
    add column skill_confidence jsonb not null default '{}'::jsonb;

-- {"listening": 6.5, ...}: known skills only, bands 1-9 in half steps.
create function public.valid_skill_bands(j jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
    select jsonb_typeof(j) = 'object' and not exists (
        select 1 from jsonb_each(j) e
        where e.key not in ('listening', 'reading', 'writing', 'speaking')
           or case when jsonb_typeof(e.value) <> 'number' then true
                   else (e.value)::numeric not between 1 and 9 or (e.value)::numeric * 2 <> floor((e.value)::numeric * 2)
              end
    );
$$;

-- {"speaking": "weak", ...}: known skills only, weak / ok / strong.
create function public.valid_skill_confidence(j jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
    select jsonb_typeof(j) = 'object' and not exists (
        select 1 from jsonb_each(j) e
        where e.key not in ('listening', 'reading', 'writing', 'speaking')
           or e.value not in ('"weak"'::jsonb, '"ok"'::jsonb, '"strong"'::jsonb)
    );
$$;

alter table public.users
    add constraint users_prev_scores_valid check (prev_scores is null or public.valid_skill_bands(prev_scores)),
    add constraint users_skill_confidence_valid check (public.valid_skill_confidence(skill_confidence));

grant update (purpose, prev_scores, skill_minimum, skill_confidence) on public.users to authenticated;

-- Skills ordered by distance from the target: the lowest measured band first (the average
-- of the last 3 counted attempts, as in lib/bands.ts). A skill with no measured band uses
-- the last official score; with neither it counts as furthest. Ties: the skill that feels
-- weakest, then listening, reading, writing, speaking.
create or replace function public.skill_gap_order(p_user uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
    select array_agg(m order by coalesce(b, prev, -1), feel, array_position(array['listening', 'reading', 'writing', 'speaking'], m))
    from (
        select m, (
            select public.official_band(array_agg(x.overall_band))
            from (
                select ua.overall_band from public.user_attempts ua
                where ua.user_id = p_user and ua.module = m and ua.context <> 'drill' and ua.overall_band is not null
                order by ua.created_at desc limit 3
            ) x
            having count(*) > 0
        ) as b,
        (u.prev_scores ->> m)::numeric as prev,
        case u.skill_confidence ->> m when 'weak' then 0 when 'strong' then 2 else 1 end as feel
        from unnest(array['listening', 'reading', 'writing', 'speaking']) m
        cross join (select prev_scores, skill_confidence from public.users where id = p_user) u
    ) s;
$$;
revoke execute on function public.skill_gap_order(uuid) from public, anon, authenticated;

create or replace function public.build_roadmap_task(p_user uuid, p_kind text, p_day date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    weakest text;
    pick public.tests_bank;
    module_pick text;
    focus text[];
    from_plan boolean := false;
    options text[];
    gap text[];
    -- 20 minutes a day: prefer practice that fits in 15.
    max_secs int := (select case when daily_minutes = 20 then 15 * 60 end from public.users where id = p_user);
begin
    if p_kind in ('micro', 'active') then
        focus := public.study_plan_focus(p_user);
        gap := public.skill_gap_order(p_user);
    end if;

    if p_kind = 'micro' then
        -- The weakest tag in this week's skills first, then the weakest anywhere.
        if focus is not null then
            select skill_tag into weakest from public.weakness_tracker
                where user_id = p_user and skill_tag <> 'vocab' and module = any (focus)
                  and exists (select 1 from public.tests_bank d where d.purpose = 'drill' and skill_tag = any (d.skill_tags))
                order by accuracy_percent asc, total_attempts desc limit 1;
            from_plan := weakest is not null;
        end if;
        -- No weak spot recorded in this week's skills yet: a drill from those skills.
        if focus is not null and weakest is null then
            select * into pick from public.tests_bank
                where purpose = 'drill' and module = any (focus) and not ('vocab' = any (skill_tags))
                order by (select count(*) from public.user_attempts ua where ua.user_id = p_user and ua.test_id = tests_bank.id), random()
                limit 1;
            from_plan := found;
        end if;
        if pick.id is null and weakest is null then
            select skill_tag into weakest from public.weakness_tracker
                where user_id = p_user and skill_tag <> 'vocab'
                  and exists (select 1 from public.tests_bank d where d.purpose = 'drill' and skill_tag = any (d.skill_tags))
                order by accuracy_percent asc, total_attempts desc limit 1;
        end if;
        if pick.id is null then
            -- With no weak spot at all (a new student), the skill furthest from the target.
            select * into pick from public.tests_bank
                where purpose = 'drill'
                  and (weakest is null or weakest = any (skill_tags))
                  and not ('vocab' = any (skill_tags))
                order by case when weakest is null then array_position(gap, module) end nulls last,
                         (select count(*) from public.user_attempts ua where ua.user_id = p_user and ua.test_id = tests_bank.id), random()
                limit 1;
        end if;
        if pick.id is null then
            select * into pick from public.tests_bank
                where purpose = 'drill' and not ('vocab' = any (skill_tags)) order by random() limit 1;
        end if;
    elsif p_kind = 'active' then
        -- This week's skills, alternating by day when there are two or more. Outside a
        -- skills week, the two skills furthest from the target take turns.
        -- A 20-minute student first looks for a short set in any of those skills (pass 0),
        -- then takes the usual pick (pass 1). Without the cap, pass 0 finds nothing.
        options := coalesce(focus, gap[1:2]);
        <<passes>>
        for pass in 0 .. 1 loop
            for i in 0 .. coalesce(array_length(options, 1), 0) - 1 loop
                module_pick := options[(extract(doy from p_day)::int + i) % array_length(options, 1) + 1];
                select * into pick from public.tests_bank
                    where purpose = 'practice' and module = module_pick and public.can_open_test(p_user, tests_bank)
                      and (pass = 1 or coalesce(time_limit_seconds, 0) <= max_secs)
                    order by (select count(*) from public.user_attempts ua where ua.user_id = p_user and ua.test_id = tests_bank.id), random()
                    limit 1;
                if found then
                    from_plan := focus is not null;
                    exit passes;
                end if;
            end loop;
        end loop;
        if pick.id is null then
            module_pick := case when extract(doy from p_day)::int % 2 = 0 then 'writing' else 'speaking' end;
            select * into pick from public.tests_bank
                where purpose = 'practice' and module = module_pick
                order by (max_secs is not null and coalesce(time_limit_seconds, 0) > max_secs),
                         (select count(*) from public.user_attempts ua where ua.user_id = p_user and ua.test_id = tests_bank.id), random()
                limit 1;
        end if;
    else
        select * into pick from public.tests_bank
            where purpose = 'drill' and 'vocab' = any (skill_tags)
            order by (select count(*) from public.user_attempts ua where ua.user_id = p_user and ua.test_id = tests_bank.id), random()
            limit 1;
    end if;
    if pick.id is null then
        return '{}'::jsonb;
    end if;
    return jsonb_build_object(
        'kind', p_kind, 'test_id', pick.id, 'module', pick.module, 'title', pick.title,
        'minutes', case when p_kind = 'active' then coalesce(pick.time_limit_seconds / 60, 20) else 5 end,
        'skill_tag', coalesce(weakest, pick.skill_tags[1]), 'done', false, 'from_plan', from_plan
    );
end;
$$;
revoke execute on function public.build_roadmap_task(uuid, text, date) from public, anon, authenticated;
