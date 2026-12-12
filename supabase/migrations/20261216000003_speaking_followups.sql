-- Dynamic Speaking Part 3 (PREMIUM_PLAN.md 5.3). The speaking-followups function hears the
-- student's Part 2 answer and writes the examiner's Part 3 questions about it. They are kept
-- here (service role only) so evaluate-speaking grades against the questions really asked,
-- never against text sent by the app. Rows are a few hours' working data; old ones are
-- removed with the speaking audio.

create table public.speaking_followups (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    test_id uuid not null references public.tests_bank(id) on delete cascade,
    questions jsonb not null,
    prompt_version text not null,
    created_at timestamptz not null default now()
);
create index speaking_followups_user_day on public.speaking_followups (user_id, created_at desc);

alter table public.speaking_followups enable row level security;
-- No policies and no grants: only Edge Functions (service role) read or write it.
revoke all on public.speaking_followups from public, anon, authenticated;

-- Clear follow-ups with the 30-day audio cleanup (they hold no student speech, only questions).
create or replace function public.forget_old_speaking_audio()
returns void
language sql
security definer
set search_path = ''
as $$
    update public.user_attempts set user_audio_url = null
    where module = 'speaking' and user_audio_url is not null and created_at < now() - interval '30 days';
    delete from public.speaking_followups where created_at < now() - interval '30 days';
$$;
revoke execute on function public.forget_old_speaking_audio() from public, anon, authenticated;
grant execute on function public.forget_old_speaking_audio() to service_role;
