-- Exam-date study plan on the server (PREMIUM_PLAN.md 5.6), so the plan screen and the
-- daily 3 tasks read the same weeks.
--
-- Layout, counted from the day the student started to their exam date:
--   week 1        baseline (only when the plan is 3+ weeks long)
--   middle        one skill a week, furthest from the target first (no band yet = furthest);
--                 with fewer weeks than skills, the furthest keep a week and the closest share
--   last 1-2      mocks and final review (2 weeks when the plan is 6+ weeks long)
--
-- Rows that have started (row_from <= this week) are frozen, so the plan never reshuffles
-- under the student. Later rows are rebuilt on every read from today's bands: skills that
-- haven't had a week yet come first. Changing the exam date keeps the frozen rows too.
--
-- The roadmap follows the current week's skills: the micro drill picks the weakest tag in
-- those skills, and the active task practises them (Writing/Speaking, or a Listening/
-- Reading set the student can open). Baseline and mock weeks keep the usual tasks.

create table public.study_plans (
    user_id uuid primary key references public.users (id) on delete cascade,
    start_on date not null,
    exam_on date not null,
    updated_at timestamptz not null default now()
);

create table public.study_plan_weeks (
    user_id uuid not null references public.users (id) on delete cascade,
    row_from int not null,
    row_to int not null,
    kind text not null check (kind in ('baseline', 'skills', 'final')),
    modules text[] not null default '{}',
    primary key (user_id, row_from)
);

alter table public.study_plans enable row level security;
alter table public.study_plan_weeks enable row level security;
-- Read only through get_study_plan(); written only by the functions below.
revoke all on public.study_plans from anon, authenticated;
revoke all on public.study_plan_weeks from anon, authenticated;

-- Skills ordered by distance from the target: no band first, then the lowest band (the
-- average of the last 3 counted attempts, same as the app's lib/bands.ts). Ties keep
-- listening, reading, writing, speaking order.
create function public.skill_gap_order(p_user uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
    select array_agg(m order by coalesce(b, -1), array_position(array['listening', 'reading', 'writing', 'speaking'], m))
    from (
        select m, (
            select public.official_band(array_agg(x.overall_band))
            from (
                select ua.overall_band from public.user_attempts ua
                where ua.user_id = p_user and ua.module = m and ua.context <> 'drill' and ua.overall_band is not null
                order by ua.created_at desc limit 3
            ) x
            having count(*) > 0
        ) as b
        from unnest(array['listening', 'reading', 'writing', 'speaking']) m
    ) s;
$$;
revoke execute on function public.skill_gap_order(uuid) from public, anon, authenticated;

-- Bring the stored plan up to date. Returns this week's number, or null when there is no
-- plan (no exam date, or the date has passed).
create function public.refresh_study_plan(p_user uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
    u public.users;
    p public.study_plans;
    today date := public.user_today(p_user);
    v_start date;
    total int;
    cur int;
    last_to int;
    final_weeks int;
    final_from int;
    skill_weeks int;
    gap text[];
    covered text[];
    ord text[];
    cand text[];
    size int;
    extra int;
    n int;
    at_ int := 1;
    w int;
    has_final boolean;
begin
    select * into u from public.users where id = p_user;
    if u.exam_date is null then
        delete from public.study_plan_weeks where user_id = p_user;
        delete from public.study_plans where user_id = p_user;
        return null;
    end if;
    if u.exam_date < today then
        return null;
    end if;

    select * into p from public.study_plans where user_id = p_user for update;
    if not found or p.exam_on < today then
        -- A new plan (or a new one after the last exam): start from the day they started,
        -- or today when that was before the last exam.
        v_start := least(today, coalesce((u.onboarded_at at time zone u.timezone)::date, today));
        if found then
            v_start := today;
            delete from public.study_plan_weeks where user_id = p_user;
        end if;
        insert into public.study_plans (user_id, start_on, exam_on) values (p_user, v_start, u.exam_date)
        on conflict (user_id) do update set start_on = excluded.start_on, exam_on = excluded.exam_on, updated_at = now();
    else
        v_start := p.start_on;
        if p.exam_on <> u.exam_date then
            update public.study_plans set exam_on = u.exam_date, updated_at = now() where user_id = p_user;
        end if;
    end if;

    total := greatest(1, ceil((u.exam_date - v_start + 1) / 7.0)::int);
    cur := least(total, greatest(1, (today - v_start) / 7 + 1));

    -- Rows that haven't started yet are rebuilt below.
    delete from public.study_plan_weeks where user_id = p_user and row_from > cur;
    select coalesce(max(row_to), 0), coalesce(bool_or(kind = 'final'), false),
           coalesce(array_agg(distinct m) filter (where m is not null), '{}')
        into last_to, has_final, covered
        from public.study_plan_weeks left join lateral unnest(modules) m on true
        where user_id = p_user;
    if has_final or last_to >= total then
        return cur;
    end if;

    if last_to = 0 and total >= 3 then
        insert into public.study_plan_weeks (user_id, row_from, row_to, kind) values (p_user, 1, 1, 'baseline');
        last_to := 1;
    end if;

    final_weeks := case when total >= 6 then 2 else 1 end;
    final_from := greatest(last_to + 1, total - final_weeks + 1);
    skill_weeks := final_from - (last_to + 1);

    if skill_weeks > 0 then
        gap := public.skill_gap_order(p_user);
        -- Skills that haven't had a week yet come first.
        select array_agg(g order by (g = any (covered)), i) into ord
            from unnest(gap) with ordinality t (g, i);
        -- Skills still waiting for a week; when weeks are short, only they are shared out.
        cand := array(select g from unnest(ord) g where not (g = any (covered)));
        if cardinality(cand) = 0 then
            cand := ord;
        end if;
        if skill_weeks >= cardinality(cand) then
            -- Enough weeks: one skill each, waiting skills first, then round again by gap.
            for w in 0 .. skill_weeks - 1 loop
                insert into public.study_plan_weeks (user_id, row_from, row_to, kind, modules)
                values (p_user, last_to + 1 + w, last_to + 1 + w, 'skills', array[ord[w % 4 + 1]]);
            end loop;
        else
            -- Fewer weeks than waiting skills: the furthest keep a week, the closest share.
            size := cardinality(cand) / skill_weeks;
            extra := cardinality(cand) % skill_weeks;
            for w in 0 .. skill_weeks - 1 loop
                n := size + case when w >= skill_weeks - extra then 1 else 0 end;
                insert into public.study_plan_weeks (user_id, row_from, row_to, kind, modules)
                values (p_user, last_to + 1 + w, last_to + 1 + w, 'skills', cand[at_:at_ + n - 1]);
                at_ := at_ + n;
            end loop;
        end if;
    end if;

    insert into public.study_plan_weeks (user_id, row_from, row_to, kind)
    values (p_user, final_from, total, 'final');
    return cur;
end;
$$;
revoke execute on function public.refresh_study_plan(uuid) from public, anon, authenticated;

-- The plan for the app: start and exam dates, this week, and the weeks in order.
create function public.get_study_plan()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    cur int;
begin
    if uid is null then
        raise exception 'not signed in' using errcode = '28000';
    end if;
    cur := public.refresh_study_plan(uid);
    if cur is null then
        return null;
    end if;
    return (
        select jsonb_build_object(
            'start_on', p.start_on,
            'exam_on', p.exam_on,
            'current_week', cur,
            'weeks', coalesce((
                select jsonb_agg(jsonb_build_object('from', w.row_from, 'to', w.row_to, 'kind', w.kind, 'modules', to_jsonb(w.modules))
                                 order by w.row_from)
                from public.study_plan_weeks w where w.user_id = uid), '[]'::jsonb))
        from public.study_plans p where p.user_id = uid
    );
end;
$$;
revoke execute on function public.get_study_plan() from public, anon;
grant execute on function public.get_study_plan() to authenticated;

-- This week's skills, or null outside a skills week.
create function public.study_plan_focus(p_user uuid)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
    cur int := public.refresh_study_plan(p_user);
begin
    if cur is null then
        return null;
    end if;
    return (select modules from public.study_plan_weeks
            where user_id = p_user and kind = 'skills' and cur between row_from and row_to);
end;
$$;
revoke execute on function public.study_plan_focus(uuid) from public, anon, authenticated;

-- The roadmap task builder, now following the plan's week. Same signature, so
-- get_today_roadmap() and swap_roadmap_task() pick it up unchanged.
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
begin
    if p_kind in ('micro', 'active') then
        focus := public.study_plan_focus(p_user);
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
            select * into pick from public.tests_bank
                where purpose = 'drill'
                  and (weakest is null or weakest = any (skill_tags))
                  and not ('vocab' = any (skill_tags))
                order by (select count(*) from public.user_attempts ua where ua.user_id = p_user and ua.test_id = tests_bank.id), random()
                limit 1;
        end if;
        if pick.id is null then
            select * into pick from public.tests_bank
                where purpose = 'drill' and not ('vocab' = any (skill_tags)) order by random() limit 1;
        end if;
    elsif p_kind = 'active' then
        -- This week's skills, alternating by day when there are two or more.
        if focus is not null then
            options := array(select f from unnest(focus) f);
            for i in 0 .. coalesce(array_length(options, 1), 0) - 1 loop
                module_pick := options[(extract(doy from p_day)::int + i) % array_length(options, 1) + 1];
                select * into pick from public.tests_bank
                    where purpose = 'practice' and module = module_pick and public.can_open_test(p_user, tests_bank)
                    order by (select count(*) from public.user_attempts ua where ua.user_id = p_user and ua.test_id = tests_bank.id), random()
                    limit 1;
                if found then
                    from_plan := true;
                    exit;
                end if;
            end loop;
        end if;
        if pick.id is null then
            module_pick := case when extract(doy from p_day)::int % 2 = 0 then 'writing' else 'speaking' end;
            select * into pick from public.tests_bank
                where purpose = 'practice' and module = module_pick
                order by (select count(*) from public.user_attempts ua where ua.user_id = p_user and ua.test_id = tests_bank.id), random()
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
