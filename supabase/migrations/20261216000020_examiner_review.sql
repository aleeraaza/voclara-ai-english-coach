-- Examiner Review (docs/PREMIUM_PLAN.md 5.8): a human marker marks one Writing or Speaking
-- attempt within 48 hours. Sold separately as a review credit ('examiner_review': an
-- access key now, a store product later). Markers are accounts listed in public.examiners
-- (added by hand in the SQL editor). They see the task and the answer, never who wrote it
-- or the AI's marks (blind marking), so returned reviews can also calibrate the grader
-- (Phase 2.4): the AI marks are copied into the review row for that.

-- 1. Credits and the product.
alter table public.users add column review_credits int not null default 0 check (review_credits >= 0);

alter table public.access_keys drop constraint access_keys_product_check;
alter table public.access_keys add constraint access_keys_product_check
    check (product in ('pro_month', 'pro_quarter', 'speaking_pack_10', 'examiner_review'));

-- Same as 20261206000003 with one more product: 'examiner_review' adds one review credit.
create or replace function public.grant_product(p_user uuid, p_product text, p_source text, p_external text)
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
    if p_product in ('speaking_pack_10', 'examiner_review') then
        insert into public.entitlements (user_id, source, product, expires_at, external_id)
        values (p_user, p_source, p_product, now(), p_external)
        on conflict (source, external_id) do nothing
        returning id into new_id;
        if new_id is null then
            return false;
        end if;
        if p_product = 'speaking_pack_10' then
            update public.users set speaking_credits = speaking_credits + 10 where id = p_user;
        else
            update public.users set review_credits = review_credits + 1 where id = p_user;
        end if;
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

-- 2. Markers and reviews.
create table public.examiners (
    user_id uuid primary key references public.users (id) on delete cascade,
    name text not null,
    active boolean not null default true,
    created_at timestamptz not null default now()
);
alter table public.examiners enable row level security;
revoke all on public.examiners from anon, authenticated;

create table public.examiner_reviews (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users (id) on delete cascade,
    attempt_id uuid not null unique references public.user_attempts (id) on delete cascade,
    module text not null check (module in ('writing', 'speaking')),
    status text not null default 'waiting' check (status in ('waiting', 'marking', 'returned', 'cancelled')),
    requested_at timestamptz not null default now(),
    due_at timestamptz not null default now() + interval '48 hours',
    examiner_id uuid references public.examiners (user_id) on delete set null,
    claimed_at timestamptz,
    returned_at timestamptz,
    -- The marker's half-band criteria (same keys as the AI report), the overall band
    -- (official_band of the criteria) and {summary, notes: [{quote, note, criterion}]}.
    criteria_json jsonb,
    overall_band numeric(2, 1),
    comments_json jsonb,
    -- The AI marks at request time, for calibration. Never sent to the marker.
    ai_band numeric(2, 1),
    ai_criteria_json jsonb
);
create index examiner_reviews_queue on public.examiner_reviews (status, due_at);
alter table public.examiner_reviews enable row level security;
revoke all on public.examiner_reviews from anon, authenticated;
-- Students read their own reviews (not the calibration columns); all writes go through RPCs.
grant select (id, user_id, attempt_id, module, status, requested_at, due_at, returned_at,
    criteria_json, overall_band, comments_json) on public.examiner_reviews to authenticated;
create policy "own reviews" on public.examiner_reviews for select to authenticated
    using (user_id = (select auth.uid()));

create function public.is_examiner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (select 1 from public.examiners where user_id = auth.uid() and active);
$$;
revoke execute on function public.is_examiner() from public, anon;
grant execute on function public.is_examiner() to authenticated;

-- 3. Student side.
create function public.request_examiner_review(p_attempt uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    a public.user_attempts;
    review_id uuid;
begin
    if uid is null then
        raise exception 'not signed in' using errcode = '28000';
    end if;
    if public.is_guest() then
        return jsonb_build_object('ok', false, 'error', 'account_required');
    end if;
    select * into a from public.user_attempts where id = p_attempt and user_id = uid;
    if not found or a.module not in ('writing', 'speaking') then
        return jsonb_build_object('ok', false, 'error', 'not_found');
    end if;
    if exists (select 1 from public.examiner_reviews where attempt_id = p_attempt and status <> 'cancelled') then
        return jsonb_build_object('ok', false, 'error', 'already');
    end if;
    -- Speaking recordings are deleted after 30 days; the marker must be able to hear them.
    if a.module = 'speaking' and (a.user_audio_url is null or a.created_at < now() - interval '25 days') then
        return jsonb_build_object('ok', false, 'error', 'too_old');
    end if;
    update public.users set review_credits = review_credits - 1 where id = uid and review_credits > 0;
    if not found then
        return jsonb_build_object('ok', false, 'error', 'no_credit');
    end if;
    delete from public.examiner_reviews where attempt_id = p_attempt and status = 'cancelled';
    insert into public.examiner_reviews (user_id, attempt_id, module, ai_band, ai_criteria_json)
    values (uid, p_attempt, a.module, a.overall_band, a.criteria_scores_json)
    returning id into review_id;
    return jsonb_build_object('ok', true, 'review_id', review_id);
end;
$$;
revoke execute on function public.request_examiner_review(uuid) from public, anon;
grant execute on function public.request_examiner_review(uuid) to authenticated;

-- A review nobody has started can be cancelled; the credit comes back.
create function public.cancel_examiner_review(p_review uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
    update public.examiner_reviews set status = 'cancelled'
        where id = p_review and user_id = auth.uid() and status = 'waiting';
    if not found then
        return false;
    end if;
    update public.users set review_credits = review_credits + 1 where id = auth.uid();
    return true;
end;
$$;
revoke execute on function public.cancel_examiner_review(uuid) from public, anon;
grant execute on function public.cancel_examiner_review(uuid) to authenticated;

-- 4. Marker side. A claim lasts 12 hours; after that another marker can take the review.
-- Nobody marks their own answer.
create function public.examiner_queue()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not public.is_examiner() then
        raise exception 'not a marker' using errcode = '42501';
    end if;
    return coalesce((
        select jsonb_agg(jsonb_build_object(
            'id', r.id, 'module', r.module, 'status', r.status, 'requested_at', r.requested_at,
            'due_at', r.due_at, 'mine', r.examiner_id = auth.uid(),
            'title', t.title) order by r.due_at)
        from public.examiner_reviews r
        join public.user_attempts a on a.id = r.attempt_id
        left join public.tests_bank t on t.id = a.test_id
        where r.user_id <> auth.uid()
          and (r.status = 'waiting'
               or (r.status = 'marking' and (r.examiner_id = auth.uid() or r.claimed_at < now() - interval '12 hours')))
    ), '[]'::jsonb);
end;
$$;
revoke execute on function public.examiner_queue() from public, anon;
grant execute on function public.examiner_queue() to authenticated;

create function public.examiner_claim(p_review uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
    if not public.is_examiner() then
        raise exception 'not a marker' using errcode = '42501';
    end if;
    update public.examiner_reviews set status = 'marking', examiner_id = auth.uid(), claimed_at = now()
        where id = p_review and user_id <> auth.uid()
          and (status = 'waiting'
               or (status = 'marking' and (examiner_id = auth.uid() or claimed_at < now() - interval '12 hours')));
    return found;
end;
$$;
revoke execute on function public.examiner_claim(uuid) from public, anon;
grant execute on function public.examiner_claim(uuid) to authenticated;

-- What the marker needs: the task and the answer. No student identity, no AI marks.
create function public.examiner_get(p_review uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    r public.examiner_reviews;
    a public.user_attempts;
    t public.tests_bank;
begin
    select * into r from public.examiner_reviews where id = p_review and examiner_id = auth.uid() and status = 'marking';
    if not found or not public.is_examiner() then
        return null;
    end if;
    select * into a from public.user_attempts where id = r.attempt_id;
    select * into t from public.tests_bank where id = a.test_id;
    return jsonb_build_object(
        'id', r.id, 'module', r.module, 'due_at', r.due_at,
        'title', t.title, 'test_type', t.test_type, 'prompt', t.passage_or_prompt,
        'extra', case when r.module = 'writing'
                      then jsonb_strip_nulls(jsonb_build_object('chart', t.extra_json -> 'chart'))
                      else jsonb_build_object('part1', t.extra_json -> 'part1', 'cue', t.extra_json -> 'cue', 'part3', t.extra_json -> 'part3') end,
        'answer', case when r.module = 'writing' then a.user_input_text end,
        'parts', case when r.module = 'speaking' then a.ai_feedback_json -> 'parts' end,
        'audio', case when r.module = 'speaking' and a.user_audio_url is not null
                      then to_jsonb(string_to_array(a.user_audio_url, ',')) end);
end;
$$;
revoke execute on function public.examiner_get(uuid) from public, anon;
grant execute on function public.examiner_get(uuid) to authenticated;

-- The marker may play a recording only while marking the attempt it belongs to.
create function public.examiner_can_hear(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.examiner_reviews r
        join public.user_attempts a on a.id = r.attempt_id
        join public.examiners e on e.user_id = r.examiner_id and e.active
        where r.examiner_id = auth.uid() and r.status = 'marking'
          and p_path = any (string_to_array(a.user_audio_url, ',')));
$$;
revoke execute on function public.examiner_can_hear(text) from public, anon;
grant execute on function public.examiner_can_hear(text) to authenticated;
create policy "markers hear claimed recordings" on storage.objects for select to authenticated
    using (bucket_id = 'speaking-audio' and public.examiner_can_hear(name));

create function public.examiner_return(p_review uuid, p_criteria jsonb, p_comments jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    r public.examiner_reviews;
    a public.user_attempts;
    keys text[];
    k text;
    v numeric;
    scores numeric[] := '{}';
    summary text := btrim(coalesce(p_comments ->> 'summary', ''));
    notes jsonb := coalesce(p_comments -> 'notes', '[]'::jsonb);
    n jsonb;
    clean jsonb := '[]'::jsonb;
    haystack text;
begin
    select * into r from public.examiner_reviews where id = p_review and examiner_id = auth.uid() and status = 'marking' for update;
    if not found or not public.is_examiner() then
        return jsonb_build_object('ok', false, 'error', 'not_yours');
    end if;
    select * into a from public.user_attempts where id = r.attempt_id;
    keys := case r.module
        when 'writing' then array['task_response', 'coherence_cohesion', 'lexical_resource', 'grammar_accuracy']
        else array['fluency_coherence', 'lexical_resource', 'grammar_accuracy', 'pronunciation'] end;
    foreach k in array keys loop
        v := (p_criteria ->> k)::numeric;
        if v is null or v < 0 or v > 9 or v * 2 <> trunc(v * 2) then
            return jsonb_build_object('ok', false, 'error', 'bad_score', 'criterion', k);
        end if;
        scores := scores || v;
    end loop;
    if length(summary) < 20 or length(summary) > 2000 then
        return jsonb_build_object('ok', false, 'error', 'bad_summary');
    end if;
    if jsonb_typeof(notes) <> 'array' or jsonb_array_length(notes) > 12 then
        return jsonb_build_object('ok', false, 'error', 'bad_notes');
    end if;
    -- Each note quotes the answer (like the AI report and the model answers).
    haystack := lower(coalesce(a.user_input_text,
        (select string_agg(p ->> 'transcript', ' ') from jsonb_array_elements(a.ai_feedback_json -> 'parts') p), ''));
    for n in select * from jsonb_array_elements(notes) loop
        if length(btrim(coalesce(n ->> 'quote', ''))) = 0 or length(n ->> 'quote') > 300
           or length(btrim(coalesce(n ->> 'note', ''))) = 0 or length(n ->> 'note') > 600
           or not ((n ->> 'criterion') = any (keys))
           or position(lower(btrim(n ->> 'quote')) in haystack) = 0 then
            return jsonb_build_object('ok', false, 'error', 'bad_note', 'quote', n ->> 'quote');
        end if;
        clean := clean || jsonb_build_object('quote', btrim(n ->> 'quote'), 'note', btrim(n ->> 'note'), 'criterion', n ->> 'criterion');
    end loop;
    update public.examiner_reviews set
        status = 'returned', returned_at = now(),
        criteria_json = (select jsonb_object_agg(key, value) from jsonb_each(p_criteria) where key = any (keys)),
        overall_band = public.official_band(scores),
        comments_json = jsonb_build_object('summary', summary, 'notes', clean)
    where id = p_review;
    return jsonb_build_object('ok', true, 'overall_band', public.official_band(scores));
end;
$$;
revoke execute on function public.examiner_return(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.examiner_return(uuid, jsonb, jsonb) to authenticated;
