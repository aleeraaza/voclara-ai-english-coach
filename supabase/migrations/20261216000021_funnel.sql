-- Launch funnel (docs/PREMIUM_PLAN.md Phase 6): onboarding → band check → first lesson →
-- first AI check → paywall → paid. Every step but one is read from tables the app already
-- has, so nothing new is tracked for it. The exception is seeing the paywall: the app logs
-- one app_events row per student, reason and day. No essay, transcript or free text is
-- ever stored; detail is one word from a fixed list.

create table public.app_events (
    user_id uuid not null references public.users (id) on delete cascade,
    name text not null check (name in ('paywall_view')),
    detail text not null default '' check (detail ~ '^[a-z_]{0,20}$'),
    day date not null default current_date,
    created_at timestamptz not null default now(),
    primary key (user_id, name, detail, day)
);
alter table public.app_events enable row level security;
revoke all on public.app_events from anon, authenticated;

create function public.log_paywall_view(p_from text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    reason text := case when p_from in ('writing', 'rewrite', 'speaking', 'sets', 'learn', 'mock', 'plan', 'review')
                        then p_from else '' end;
begin
    if auth.uid() is null then
        return;
    end if;
    insert into public.app_events (user_id, name, detail) values (auth.uid(), 'paywall_view', reason)
    on conflict do nothing;
end;
$$;
revoke execute on function public.log_paywall_view(text) from public, anon;
grant execute on function public.log_paywall_view(text) to authenticated;

-- For the owner, in the SQL editor:  select * from public.funnel('2026-12-01', current_date);
-- Counts the people who started in the window (guests included) and how many of them
-- reached each step, ever. Paid ignores admin grants and DEVTEST- keys.
create function public.funnel(p_from date, p_to date)
returns table (step int, name text, people bigint, percent numeric)
language sql
stable
security definer
set search_path = ''
as $$
    with cohort as (
        select u.id, u.onboarded_at, u.diagnostic_completed_at, coalesce(a.is_anonymous, false) as guest
        from public.users u
        join auth.users a on a.id = u.id
        where u.created_at >= p_from and u.created_at < p_to + 1
    ),
    steps as (
        select 1 as step, 'started' as name, count(*) as people from cohort
        union all select 2, 'started with an account', count(*) filter (where not guest) from cohort
        union all select 3, 'onboarded', count(*) filter (where onboarded_at is not null) from cohort
        union all select 4, 'band check done', count(*) filter (where diagnostic_completed_at is not null) from cohort
        union all select 5, 'first lesson', count(*) from cohort c
            where exists (select 1 from public.lesson_progress p where p.user_id = c.id)
        union all select 6, 'first AI check (writing or speaking)', count(*) from cohort c
            where exists (select 1 from public.user_attempts t where t.user_id = c.id and t.module in ('writing', 'speaking'))
        union all select 7, 'saw the paywall', count(*) from cohort c
            where exists (select 1 from public.app_events e where e.user_id = c.id and e.name = 'paywall_view')
        union all select 8, 'paid', count(*) from cohort c
            where exists (select 1 from public.entitlements e where e.user_id = c.id and e.source <> 'admin'
                          and coalesce(e.external_id, '') not like 'DEVTEST-%')
    )
    select s.step, s.name, s.people,
           round(100.0 * s.people / nullif((select people from steps where step = 1), 0), 1)
    from steps s order by s.step;
$$;
revoke execute on function public.funnel(date, date) from public, anon, authenticated;
grant execute on function public.funnel(date, date) to service_role;

-- Which paywall reasons lead to a payment, for the same window.
create function public.paywall_reasons(p_from date, p_to date)
returns table (reason text, people bigint, paid bigint)
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(nullif(e.detail, ''), 'direct'), count(distinct e.user_id),
           count(distinct e.user_id) filter (where exists (
               select 1 from public.entitlements x where x.user_id = e.user_id and x.source <> 'admin'
                 and coalesce(x.external_id, '') not like 'DEVTEST-%' and x.created_at >= e.created_at))
    from public.app_events e
    where e.name = 'paywall_view' and e.day >= p_from and e.day <= p_to
    group by 1 order by 2 desc;
$$;
revoke execute on function public.paywall_reasons(date, date) from public, anon, authenticated;
grant execute on function public.paywall_reasons(date, date) to service_role;
