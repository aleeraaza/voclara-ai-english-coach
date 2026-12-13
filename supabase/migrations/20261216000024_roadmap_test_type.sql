-- The daily practice task now follows the student's test: a General Training student gets
-- General Training or shared sets (General Training first), an Academic student never gets
-- a General Training-only set (the new GT Reading sets in 20261216000023). Otherwise the
-- same as 20261216000022.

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
    -- Practice sets for the student's own test (or for both).
    v_type text := (select test_type from public.users where id = p_user);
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
                      and test_type in ('both', v_type)
                      and (pass = 1 or coalesce(time_limit_seconds, 0) <= max_secs)
                    order by (test_type <> v_type), (select count(*) from public.user_attempts ua where ua.user_id = p_user and ua.test_id = tests_bank.id), random()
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
                where purpose = 'practice' and module = module_pick and test_type in ('both', v_type)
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
