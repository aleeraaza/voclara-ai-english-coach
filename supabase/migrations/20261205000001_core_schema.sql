-- Core schema from PRD section 7.3, with these safety changes:
--   * users can edit only their own goal/profile columns. plan_status, speaking_credits
--     and streak_count are written by the server (Edge Functions with the service role),
--     otherwise any user could make themselves "pro" from the app.
--   * tests_bank answers and explanations are never readable from the app; marking
--     happens on the server.
--   * user_attempts, weakness_tracker and daily_roadmap are read-only for the app; the
--     grading functions write them, so scores can't be forged.
--   * a users row is created automatically when someone signs up.

-- 1. USERS (extends auth.users)
create table public.users (
    id uuid primary key references auth.users (id) on delete cascade,
    full_name text,
    test_type text not null default 'academic' check (test_type in ('academic', 'general')),
    target_band numeric(2, 1) not null default 7.0 check (target_band between 4.0 and 9.0),
    exam_date date,
    daily_minutes int not null default 45 check (daily_minutes in (20, 45, 60)),
    explanation_lang text not null default 'en' check (explanation_lang in ('en', 'ur_hi')),
    onboarded_at timestamptz,
    plan_status text not null default 'free' check (plan_status in ('free', 'pro')),
    speaking_credits int not null default 2 check (speaking_credits >= 0),
    writing_credits int not null default 2 check (writing_credits >= 0),
    streak_count int not null default 0,
    created_at timestamptz not null default now()
);

-- 2. TESTS BANK
create table public.tests_bank (
    id uuid primary key default gen_random_uuid(),
    module text not null check (module in ('listening', 'reading', 'writing', 'speaking')),
    test_type text not null default 'academic' check (test_type in ('academic', 'general', 'both')),
    difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
    title text not null,
    passage_or_prompt text,
    audio_url text,
    image_url text,
    questions_json jsonb not null default '[]'::jsonb,
    answers_json jsonb not null default '[]'::jsonb,
    explanations_json jsonb not null default '[]'::jsonb,
    skill_tags text[] not null default '{}',
    is_free boolean not null default false,
    created_at timestamptz not null default now()
);

-- 3. USER ATTEMPTS
create table public.user_attempts (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users (id) on delete cascade,
    test_id uuid references public.tests_bank (id) on delete set null,
    module text not null check (module in ('listening', 'reading', 'writing', 'speaking')),
    user_input_text text,
    user_audio_url text,
    overall_band numeric(2, 1) not null,
    criteria_scores_json jsonb not null default '{}'::jsonb,
    ai_feedback_json jsonb not null default '{}'::jsonb,
    -- Version of the grading prompt used, so old scores can be traced.
    prompt_version text,
    time_spent_seconds int not null default 0,
    created_at timestamptz not null default now()
);
create index user_attempts_user_created on public.user_attempts (user_id, created_at desc);

-- 4. WEAKNESS TRACKER
create table public.weakness_tracker (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users (id) on delete cascade,
    module text not null,
    skill_tag text not null,
    total_attempts int not null default 0,
    mistake_count int not null default 0,
    accuracy_percent numeric(5, 2) generated always as (
        case when total_attempts > 0
            then ((total_attempts - mistake_count)::numeric / total_attempts::numeric) * 100
            else 100.0 end
    ) stored,
    updated_at timestamptz not null default now(),
    constraint unique_user_skill unique (user_id, skill_tag)
);

-- 5. DAILY ROADMAP
create table public.daily_roadmap (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users (id) on delete cascade,
    roadmap_date date not null default current_date,
    task_1_json jsonb not null default '{}'::jsonb,
    task_2_json jsonb not null default '{}'::jsonb,
    task_3_json jsonb not null default '{}'::jsonb,
    completed_count int not null default 0,
    is_completed boolean not null default false,
    created_at timestamptz not null default now(),
    constraint unique_user_date unique (user_id, roadmap_date)
);

-- ROW LEVEL SECURITY
alter table public.users enable row level security;
alter table public.tests_bank enable row level security;
alter table public.user_attempts enable row level security;
alter table public.weakness_tracker enable row level security;
alter table public.daily_roadmap enable row level security;

create policy "Users read own record" on public.users
    for select to authenticated using ((select auth.uid()) = id);
create policy "Users update own record" on public.users
    for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Signed-in users read tests" on public.tests_bank
    for select to authenticated using (true);

create policy "Users read own attempts" on public.user_attempts
    for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users read own weaknesses" on public.weakness_tracker
    for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users read own roadmap" on public.daily_roadmap
    for select to authenticated using ((select auth.uid()) = user_id);

-- COLUMN PRIVILEGES (RLS picks rows; these pick columns and actions)
revoke all on public.users, public.tests_bank, public.user_attempts,
    public.weakness_tracker, public.daily_roadmap from anon, authenticated;

grant select on public.users to authenticated;
grant update (full_name, test_type, target_band, exam_date, daily_minutes, explanation_lang, onboarded_at)
    on public.users to authenticated;

-- Everything except answers_json and explanations_json.
grant select (id, module, test_type, difficulty, title, passage_or_prompt, audio_url, image_url,
    questions_json, skill_tags, is_free, created_at)
    on public.tests_bank to authenticated;

grant select on public.user_attempts, public.weakness_tracker, public.daily_roadmap to authenticated;

-- NEW USER -> users row
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.users (id, full_name)
    values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'));
    return new;
end;
$$;

create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- SPEAKING AUDIO STORAGE: private bucket, each user writes only under "<their id>/".
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('speaking-audio', 'speaking-audio', false, 10485760,
    array['audio/m4a', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/webm']);

create policy "Users upload own speaking audio" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'speaking-audio' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Users read own speaking audio" on storage.objects
    for select to authenticated
    using (bucket_id = 'speaking-audio' and (storage.foldername(name))[1] = (select auth.uid())::text);
