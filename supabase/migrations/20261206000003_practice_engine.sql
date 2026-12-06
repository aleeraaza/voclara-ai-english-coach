-- Sprint 2-5 engine: test purposes, safe test reads, server-side marking for Reading and
-- Listening, attempt contexts, streaks, daily roadmap, mock sessions, Pro access.

------------------------------------------------------------------------------------------
-- CONTENT
------------------------------------------------------------------------------------------
alter table public.tests_bank
    add column slug text unique,
    -- practice: normal sets; diagnostic: the band check; drill: 5-minute micro drills;
    -- mock: sets reserved for the full mock exam.
    add column purpose text not null default 'practice'
        check (purpose in ('practice', 'diagnostic', 'drill', 'mock')),
    -- Listening script as [{id, speaker, text}]. Sent to the app only when there is no
    -- recorded audio yet (the app reads it aloud with text-to-speech) and after an attempt.
    add column transcript_json jsonb not null default '[]'::jsonb,
    -- Writing Task 1 chart data, speaking Part 1/3 questions, time limits, etc.
    add column extra_json jsonb not null default '{}'::jsonb,
    add column time_limit_seconds int,
    add column sort_order int not null default 0;

grant select (slug, purpose, extra_json, time_limit_seconds, sort_order) on public.tests_bank to authenticated;

------------------------------------------------------------------------------------------
-- USERS: streak date, timezone, band check
------------------------------------------------------------------------------------------
alter table public.users
    add column timezone text not null default 'Asia/Karachi',
    add column last_streak_date date,
    add column longest_streak int not null default 0,
    add column diagnostic_completed_at timestamptz,
    add column pro_until timestamptz;

grant update (timezone) on public.users to authenticated;

create function public.user_today(p_user uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
    select (now() at time zone coalesce((select timezone from public.users where id = p_user), 'Asia/Karachi'))::date;
$$;
revoke execute on function public.user_today(uuid) from public, anon, authenticated;

-- Free plan: listening/reading practice sets marked is_free, plus the band check and drills.
-- Writing and speaking are open but metered by AI credits. Mock sets need Pro.
create function public.can_open_test(p_user uuid, t public.tests_bank)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select t.purpose in ('diagnostic', 'drill')
        or t.module in ('writing', 'speaking') and t.purpose = 'practice'
        or (t.is_free and t.purpose = 'practice')
        or coalesce((select plan_status = 'pro' from public.users where id = p_user), false);
$$;
revoke execute on function public.can_open_test(uuid, public.tests_bank) from public, anon, authenticated;

------------------------------------------------------------------------------------------
-- ATTEMPTS: context (practice, diagnostic, mock, drill, roadmap) and mock link
------------------------------------------------------------------------------------------
create table public.mock_sessions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users (id) on delete cascade,
    started_at timestamptz not null default now(),
    completed_at timestamptz,
    overall_band numeric(2, 1),
    bands_json jsonb not null default '{}'::jsonb
);
alter table public.mock_sessions enable row level security;
create policy "Users read own mocks" on public.mock_sessions
    for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.mock_sessions from anon, authenticated;
grant select on public.mock_sessions to authenticated;

alter table public.user_attempts
    add column context text not null default 'practice'
        check (context in ('practice', 'diagnostic', 'mock', 'drill')),
    add column mock_id uuid references public.mock_sessions (id) on delete set null,
    -- 'graded' for everything today; kept so slow grading can become async later.
    add column status text not null default 'graded' check (status in ('graded', 'failed'));

------------------------------------------------------------------------------------------
-- SAFE TEST READ: never includes answers_json / explanations_json.
------------------------------------------------------------------------------------------
create function public.get_test(p_test uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    t public.tests_bank;
begin
    if auth.uid() is null then
        raise exception 'not signed in' using errcode = '28000';
    end if;
    select * into t from public.tests_bank where id = p_test;
    if not found then
        return null;
    end if;
    if not public.can_open_test(auth.uid(), t) then
        return jsonb_build_object('id', t.id, 'locked', true, 'title', t.title, 'module', t.module);
    end if;
    return jsonb_build_object(
        'locked', false,
        'id', t.id, 'slug', t.slug, 'module', t.module, 'purpose', t.purpose,
        'test_type', t.test_type, 'difficulty', t.difficulty, 'title', t.title,
        'passage_or_prompt', t.passage_or_prompt, 'audio_url', t.audio_url, 'image_url', t.image_url,
        'questions', t.questions_json, 'skill_tags', t.skill_tags, 'extra', t.extra_json,
        'time_limit_seconds', t.time_limit_seconds,
        -- Text-to-speech fallback: the script is needed to play the test at all.
        'transcript', case when t.module = 'listening' and t.audio_url is null then t.transcript_json else '[]'::jsonb end
    );
end;
$$;
revoke execute on function public.get_test(uuid) from public, anon;
grant execute on function public.get_test(uuid) to authenticated;

------------------------------------------------------------------------------------------
-- MARKING (Reading and Listening)
------------------------------------------------------------------------------------------
-- Lower-case, trim, collapse spaces, drop surrounding punctuation and a leading article
-- difference is NOT forgiven (IELTS marks "the" mistakes), only case and spacing.
create function public.normalise_answer(p text)
returns text
language sql
immutable
as $$
    select regexp_replace(lower(btrim(coalesce(p, ''), E' \t\n.,;:!?"''')), '\s+', ' ', 'g');
$$;

-- Raw score out of 40 -> band, using the widely published Academic Reading / Listening
-- style conversion. Shorter sets are scaled to 40 first.
create function public.raw_to_band(p_correct int, p_total int, p_module text)
returns numeric
language plpgsql
immutable
as $$
declare
    s int;
begin
    if p_total <= 0 then
        return 0;
    end if;
    s := round(p_correct::numeric * 40 / p_total);
    if p_module = 'listening' then
        return case
            when s >= 39 then 9.0 when s >= 37 then 8.5 when s >= 35 then 8.0 when s >= 32 then 7.5
            when s >= 30 then 7.0 when s >= 26 then 6.5 when s >= 23 then 6.0 when s >= 18 then 5.5
            when s >= 16 then 5.0 when s >= 13 then 4.5 when s >= 10 then 4.0 when s >= 8 then 3.5
            when s >= 6 then 3.0 when s >= 4 then 2.5 when s >= 1 then 2.0 else 1.0 end;
    end if;
    return case
        when s >= 39 then 9.0 when s >= 37 then 8.5 when s >= 35 then 8.0 when s >= 33 then 7.5
        when s >= 30 then 7.0 when s >= 27 then 6.5 when s >= 23 then 6.0 when s >= 19 then 5.5
        when s >= 15 then 5.0 when s >= 13 then 4.5 when s >= 10 then 4.0 when s >= 8 then 3.5
        when s >= 6 then 3.0 when s >= 4 then 2.5 when s >= 1 then 2.0 else 1.0 end;
end;
$$;

-- Marks an objective test for the signed-in user, stores the attempt, and returns the
-- per-question review (with proof sentences) that the app shows after submitting.
create function public.submit_objective_attempt(
    p_test uuid,
    p_answers jsonb,
    p_time_spent int default 0,
    p_context text default 'practice',
    p_mock uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    t public.tests_bank;
    q jsonb;
    qid text;
    given text;
    accepted jsonb;
    expl jsonb;
    ok boolean;
    correct int := 0;
    total int := 0;
    results jsonb := '[]'::jsonb;
    band numeric;
    tag text;
    tag_stats jsonb := '{}'::jsonb;
    attempt_id uuid;
begin
    if uid is null then
        raise exception 'not signed in' using errcode = '28000';
    end if;
    if p_context not in ('practice', 'diagnostic', 'mock', 'drill') then
        raise exception 'bad context';
    end if;
    select * into t from public.tests_bank where id = p_test;
    -- Reading/Listening sets, plus 5-minute drills of any module (grammar and vocabulary
    -- drills are multiple choice too).
    if not found or not (t.module in ('reading', 'listening') or t.purpose = 'drill') then
        raise exception 'objective test not found';
    end if;
    if not public.can_open_test(uid, t) then
        raise exception 'pro_required' using errcode = 'P0001';
    end if;
    if p_mock is not null and not exists (
        select 1 from public.mock_sessions where id = p_mock and user_id = uid and completed_at is null
    ) then
        raise exception 'mock not found';
    end if;

    for q in select * from jsonb_array_elements(t.questions_json) loop
        qid := q ->> 'id';
        given := coalesce(p_answers ->> qid, '');
        select a -> 'accepted' into accepted
            from jsonb_array_elements(t.answers_json) a where a ->> 'id' = qid;
        select e into expl
            from jsonb_array_elements(t.explanations_json) e where e ->> 'id' = qid;
        ok := exists (
            select 1 from jsonb_array_elements_text(coalesce(accepted, '[]'::jsonb)) acc
            where public.normalise_answer(acc) = public.normalise_answer(given)
        ) and public.normalise_answer(given) <> '';
        total := total + 1;
        if ok then correct := correct + 1; end if;

        tag := coalesce(q ->> 'skill_tag', t.module || '_general');
        tag_stats := jsonb_set(tag_stats, array[tag], jsonb_build_object(
            'attempts', coalesce((tag_stats -> tag ->> 'attempts')::int, 0) + 1,
            'mistakes', coalesce((tag_stats -> tag ->> 'mistakes')::int, 0) + case when ok then 0 else 1 end
        ));

        results := results || jsonb_build_object(
            'id', qid,
            'given', given,
            'correct', ok,
            'answer', coalesce(accepted ->> 0, ''),
            'explanation', coalesce(expl ->> 'explanation', ''),
            'explanation_ur', expl ->> 'explanation_ur',
            'proof', expl ->> 'proof',
            'segment', expl ->> 'segment',
            'trap', expl ->> 'trap',
            'skill_tag', tag
        );
    end loop;

    band := public.raw_to_band(correct, total, t.module);

    insert into public.user_attempts (user_id, test_id, module, overall_band, criteria_scores_json,
        ai_feedback_json, time_spent_seconds, context, mock_id)
    values (uid, t.id, t.module, band, jsonb_build_object('correct', correct, 'total', total),
        jsonb_build_object('results', results), greatest(0, coalesce(p_time_spent, 0)), p_context, p_mock)
    returning id into attempt_id;

    for tag in select jsonb_object_keys(tag_stats) loop
        perform public.record_weakness(uid, t.module, tag,
            (tag_stats -> tag ->> 'attempts')::int, (tag_stats -> tag ->> 'mistakes')::int);
    end loop;

    return jsonb_build_object(
        'attempt_id', attempt_id, 'band', band, 'correct', correct, 'total', total,
        'results', results, 'transcript', t.transcript_json, 'passage', t.passage_or_prompt
    );
end;
$$;
revoke execute on function public.submit_objective_attempt(uuid, jsonb, int, text, uuid) from public, anon;
grant execute on function public.submit_objective_attempt(uuid, jsonb, int, text, uuid) to authenticated;

-- Review of a past objective attempt (the same shape as submit returns).
create function public.get_attempt_review(p_attempt uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
    select jsonb_build_object(
        'attempt_id', a.id, 'module', a.module, 'band', a.overall_band,
        'correct', a.criteria_scores_json -> 'correct', 'total', a.criteria_scores_json -> 'total',
        'criteria', a.criteria_scores_json, 'feedback', a.ai_feedback_json,
        'results', a.ai_feedback_json -> 'results', 'transcript', t.transcript_json,
        'passage', t.passage_or_prompt, 'test_title', t.title, 'test_id', t.id,
        'questions', t.questions_json, 'user_input_text', a.user_input_text, 'created_at', a.created_at,
        'extra', t.extra_json
    )
    from public.user_attempts a
    left join public.tests_bank t on t.id = a.test_id
    where a.id = p_attempt and a.user_id = auth.uid();
$$;
revoke execute on function public.get_attempt_review(uuid) from public, anon;
grant execute on function public.get_attempt_review(uuid) to authenticated;

------------------------------------------------------------------------------------------
-- DAILY ROADMAP (PRD Flow 3)
------------------------------------------------------------------------------------------
-- Task 1: a 5-minute drill for the weakest skill. Task 2: a Writing or Speaking task
-- (alternating by day). Task 3: a vocabulary drill. Each task is {kind, test_id, title,
-- minutes, skill_tag, done}.
create function public.build_roadmap_task(p_user uuid, p_kind text, p_day date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    weakest text;
    pick public.tests_bank;
    module_pick text;
begin
    if p_kind = 'micro' then
        select skill_tag into weakest from public.weakness_tracker
            where user_id = p_user and skill_tag <> 'vocab'
              and exists (select 1 from public.tests_bank d where d.purpose = 'drill' and skill_tag = any (d.skill_tags))
            order by accuracy_percent asc, total_attempts desc limit 1;
        select * into pick from public.tests_bank
            where purpose = 'drill'
              and (weakest is null or weakest = any (skill_tags))
              and not ('vocab' = any (skill_tags))
            order by (select count(*) from public.user_attempts ua where ua.user_id = p_user and ua.test_id = tests_bank.id), random()
            limit 1;
        if not found then
            select * into pick from public.tests_bank
                where purpose = 'drill' and not ('vocab' = any (skill_tags)) order by random() limit 1;
        end if;
    elsif p_kind = 'active' then
        module_pick := case when extract(doy from p_day)::int % 2 = 0 then 'writing' else 'speaking' end;
        select * into pick from public.tests_bank
            where purpose = 'practice' and module = module_pick
            order by (select count(*) from public.user_attempts ua where ua.user_id = p_user and ua.test_id = tests_bank.id), random()
            limit 1;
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
        'skill_tag', coalesce(weakest, pick.skill_tags[1]), 'done', false
    );
end;
$$;
revoke execute on function public.build_roadmap_task(uuid, text, date) from public, anon, authenticated;

create function public.get_today_roadmap()
returns public.daily_roadmap
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    today date;
    r public.daily_roadmap;
begin
    if uid is null then
        raise exception 'not signed in' using errcode = '28000';
    end if;
    today := public.user_today(uid);
    select * into r from public.daily_roadmap where user_id = uid and roadmap_date = today;
    if found then
        return r;
    end if;
    insert into public.daily_roadmap (user_id, roadmap_date, task_1_json, task_2_json, task_3_json)
    values (uid, today,
        public.build_roadmap_task(uid, 'micro', today),
        public.build_roadmap_task(uid, 'active', today),
        public.build_roadmap_task(uid, 'vocab', today))
    on conflict (user_id, roadmap_date) do nothing
    returning * into r;
    if r.id is null then
        select * into r from public.daily_roadmap where user_id = uid and roadmap_date = today;
    end if;
    return r;
end;
$$;
revoke execute on function public.get_today_roadmap() from public, anon;
grant execute on function public.get_today_roadmap() to authenticated;

------------------------------------------------------------------------------------------
-- AFTER EVERY ATTEMPT: streak, roadmap ticks, mock progress
------------------------------------------------------------------------------------------
create function public.after_attempt()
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
begin
    -- Streak: first attempt of the day extends it (or restarts it after a missed day).
    select * into u from public.users where id = new.user_id for update;
    if u.last_streak_date is distinct from today then
        update public.users set
            streak_count = case when u.last_streak_date = today - 1 then u.streak_count + 1 else 1 end,
            longest_streak = greatest(u.longest_streak,
                case when u.last_streak_date = today - 1 then u.streak_count + 1 else 1 end),
            last_streak_date = today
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

-- Same rule as supabase/functions/_shared/band.ts: .25 rounds up to .5, .75 to the next band.
create function public.official_band(p_scores numeric[])
returns numeric
language plpgsql
immutable
as $$
declare
    avg_score numeric;
    whole numeric;
    frac numeric;
begin
    select avg(s) into avg_score from unnest(p_scores) s;
    whole := floor(avg_score);
    frac := avg_score - whole;
    return case when frac < 0.25 then whole when frac < 0.75 then whole + 0.5 else whole + 1 end;
end;
$$;

create trigger on_attempt_created
    after insert on public.user_attempts
    for each row execute function public.after_attempt();

create function public.start_mock()
returns uuid
language sql
security definer
set search_path = ''
as $$
    insert into public.mock_sessions (user_id) values (auth.uid()) returning id;
$$;
revoke execute on function public.start_mock() from public, anon;
grant execute on function public.start_mock() to authenticated;

------------------------------------------------------------------------------------------
-- PRO ACCESS: entitlements decide access, whatever the payment source.
------------------------------------------------------------------------------------------
create table public.entitlements (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users (id) on delete cascade,
    source text not null check (source in ('google_play', 'revenuecat', 'access_key', 'admin')),
    product text not null,
    starts_at timestamptz not null default now(),
    expires_at timestamptz not null,
    external_id text,
    created_at timestamptz not null default now(),
    unique (source, external_id)
);
alter table public.entitlements enable row level security;
create policy "Users read own entitlements" on public.entitlements
    for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.entitlements from anon, authenticated;
grant select on public.entitlements to authenticated;

-- Single-use keys sold through JazzCash / Easypaisa / UPI on the web (PRD 6.1).
create table public.access_keys (
    code text primary key,
    product text not null check (product in ('pro_month', 'pro_quarter', 'speaking_pack_10')),
    created_at timestamptz not null default now(),
    redeemed_by uuid references public.users (id) on delete set null,
    redeemed_at timestamptz
);
alter table public.access_keys enable row level security;
revoke all on public.access_keys from anon, authenticated;

-- Recomputes plan_status and pro_until from entitlements.
create function public.refresh_plan(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    until timestamptz;
begin
    select max(expires_at) into until from public.entitlements
        where user_id = p_user and product like 'pro_%' and expires_at > now();
    update public.users set
        plan_status = case when until is null then 'free' else 'pro' end,
        pro_until = until
    where id = p_user;
end;
$$;
revoke execute on function public.refresh_plan(uuid) from public, anon, authenticated;

-- Grants a product: Pro adds time and tops speaking credits up to 20; packs add 10.
-- Idempotent per (source, external id), so a webhook delivered twice grants once.
-- Returns false when that purchase was already granted.
create function public.grant_product(p_user uuid, p_product text, p_source text, p_external text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    base timestamptz;
    days int;
    new_id uuid;
begin
    if p_product = 'speaking_pack_10' then
        insert into public.entitlements (user_id, source, product, expires_at, external_id)
        values (p_user, p_source, p_product, now(), p_external)
        on conflict (source, external_id) do nothing
        returning id into new_id;
        if new_id is null then
            return false;
        end if;
        update public.users set speaking_credits = speaking_credits + 10 where id = p_user;
        return true;
    end if;
    days := case p_product when 'pro_month' then 30 when 'pro_quarter' then 90 else null end;
    if days is null then
        raise exception 'unknown product %', p_product;
    end if;
    select greatest(now(), coalesce(max(expires_at), now())) into base
        from public.entitlements where user_id = p_user and product like 'pro_%';
    insert into public.entitlements (user_id, source, product, starts_at, expires_at, external_id)
    values (p_user, p_source, p_product, base, base + make_interval(days => days), p_external)
    on conflict (source, external_id) do nothing
    returning id into new_id;
    if new_id is null then
        return false;
    end if;
    update public.users set speaking_credits = greatest(speaking_credits, 20) where id = p_user;
    perform public.refresh_plan(p_user);
    return true;
end;
$$;
revoke execute on function public.grant_product(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.grant_product(uuid, text, text, text) to service_role;

-- Ends Pro early (refund or cancellation from the store).
create function public.revoke_product(p_user uuid, p_source text, p_external text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    update public.entitlements set expires_at = least(expires_at, now())
        where user_id = p_user and source = p_source and external_id = p_external;
    perform public.refresh_plan(p_user);
end;
$$;
revoke execute on function public.revoke_product(uuid, text, text) from public, anon, authenticated;
grant execute on function public.revoke_product(uuid, text, text) to service_role;

-- Makes single-use access keys to sell through JazzCash / Easypaisa / UPI. Run it in the
-- SQL editor: select * from public.create_access_keys('pro_month', 10);
create function public.create_access_keys(p_product text, p_count int)
returns setof text
language plpgsql
security definer
set search_path = ''
as $$
declare
    code text;
begin
    for i in 1..least(greatest(p_count, 1), 500) loop
        code := 'IP-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-'
            || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-'
            || upper(substr(md5(gen_random_uuid()::text), 1, 4));
        insert into public.access_keys (code, product) values (code, p_product);
        return next code;
    end loop;
end;
$$;
revoke execute on function public.create_access_keys(text, int) from public, anon, authenticated;
grant execute on function public.create_access_keys(text, int) to service_role;

create function public.redeem_access_key(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    k public.access_keys;
begin
    if uid is null then
        raise exception 'not signed in' using errcode = '28000';
    end if;
    select * into k from public.access_keys where code = upper(btrim(p_code)) for update;
    if not found then
        return jsonb_build_object('ok', false, 'error', 'invalid');
    end if;
    if k.redeemed_at is not null then
        return jsonb_build_object('ok', false, 'error', 'used');
    end if;
    update public.access_keys set redeemed_by = uid, redeemed_at = now() where code = k.code;
    perform public.grant_product(uid, k.product, 'access_key', k.code);
    return jsonb_build_object('ok', true, 'product', k.product);
end;
$$;
revoke execute on function public.redeem_access_key(text) from public, anon;
grant execute on function public.redeem_access_key(text) to authenticated;

-- Called by the app on start so an expired Pro drops back to Free.
create function public.refresh_my_plan()
returns void
language sql
security definer
set search_path = ''
as $$
    select public.refresh_plan(auth.uid());
$$;
revoke execute on function public.refresh_my_plan() from public, anon;
grant execute on function public.refresh_my_plan() to authenticated;

------------------------------------------------------------------------------------------
-- RAW AUDIO RETENTION: speaking recordings older than 30 days are removed by the
-- cleanup-audio Edge Function (Supabase only allows deletes through the Storage API).
create function public.old_speaking_audio(p_limit int default 500)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
    select name from storage.objects
    where bucket_id = 'speaking-audio' and created_at < now() - interval '30 days'
    order by created_at limit p_limit;
$$;
revoke execute on function public.old_speaking_audio(int) from public, anon, authenticated;
grant execute on function public.old_speaking_audio(int) to service_role;

create function public.forget_old_speaking_audio()
returns void
language sql
security definer
set search_path = ''
as $$
    update public.user_attempts set user_audio_url = null
    where module = 'speaking' and user_audio_url is not null and created_at < now() - interval '30 days';
$$;
revoke execute on function public.forget_old_speaking_audio() from public, anon, authenticated;
grant execute on function public.forget_old_speaking_audio() to service_role;
