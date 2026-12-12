-- Writing rewrite loop (PREMIUM_PLAN.md 5.1). A Pro student edits a marked essay and sends
-- it again; evaluate-writing stores the new attempt with context 'rewrite' and rewrite_of
-- pointing at the first essay of the chain. Rewrites never count towards bands, the study
-- plan or the weakness tracker (the student had the feedback in front of them), but they
-- still keep the streak alive and tick today's task like any attempt.

alter table public.user_attempts drop constraint user_attempts_context_check;
alter table public.user_attempts add constraint user_attempts_context_check
    check (context in ('practice', 'diagnostic', 'mock', 'drill', 'rewrite'));

-- The first essay of the chain (every rewrite points at it, not at the version before).
alter table public.user_attempts
    add column rewrite_of uuid references public.user_attempts (id) on delete cascade;
create index user_attempts_rewrite_of on public.user_attempts (rewrite_of) where rewrite_of is not null;

-- Same as before, but rewrites are left out like drills.
create or replace function public.skill_gap_order(p_user uuid)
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
                where ua.user_id = p_user and ua.module = m and ua.context not in ('drill', 'rewrite')
                  and ua.overall_band is not null
                order by ua.created_at desc limit 3
            ) x
            having count(*) > 0
        ) as b
        from unnest(array['listening', 'reading', 'writing', 'speaking']) m
    ) s;
$$;

-- Same as before, plus the rewrite chain: every version of this essay (oldest first), and
-- the version just before this one (its band, criteria and text) for the before/after view.
create or replace function public.get_attempt_review(p_attempt uuid)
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
        'extra', t.extra_json,
        'context', a.context,
        'chain', case when a.module = 'writing' then (
            select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'band', c.overall_band, 'created_at', c.created_at)
                order by c.created_at), '[]'::jsonb)
            from public.user_attempts c
            where c.user_id = a.user_id
              and (c.id = coalesce(a.rewrite_of, a.id) or c.rewrite_of = coalesce(a.rewrite_of, a.id))
        ) else '[]'::jsonb end,
        'previous', (
            select jsonb_build_object('id', p.id, 'band', p.overall_band, 'criteria', p.criteria_scores_json,
                'essay', p.user_input_text, 'created_at', p.created_at)
            from public.user_attempts p
            where a.rewrite_of is not null and p.user_id = a.user_id and p.created_at < a.created_at
              and (p.id = a.rewrite_of or p.rewrite_of = a.rewrite_of)
            order by p.created_at desc
            limit 1
        )
    )
    from public.user_attempts a
    left join public.tests_bank t on t.id = a.test_id
    where a.id = p_attempt and a.user_id = auth.uid();
$$;
