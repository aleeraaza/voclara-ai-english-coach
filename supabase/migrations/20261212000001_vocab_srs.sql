-- Phase 5.5 (first release): vocabulary cards with spaced review, the guided session's
-- third step. Cards come from a topic word bank (seeded by build-vocab.mjs) and from the
-- vocabulary fixes in the student's own Writing reports. Spacing is SM-2 style.
-- Free plan: up to 20 cards in total. Pro: no limit. Enforced here, never only in the UI.
-- Also: swap one step of today's roadmap (once per step).

create table public.vocab_words (
    id text primary key,
    topic text not null,
    word text not null,
    part_of_speech text not null,
    meaning text not null,
    example text not null,
    order_index int not null
);

create table public.vocab_cards (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users (id) on delete cascade,
    word_id text references public.vocab_words (id) on delete set null,
    front text not null,
    part_of_speech text,
    meaning text not null,
    example text,
    source text not null check (source in ('bank', 'writing')),
    -- "You wrote ..." for cards from a Writing report.
    note text,
    ease numeric(3, 2) not null default 2.5,
    interval_days int not null default 0,
    reps int not null default 0,
    due_on date not null,
    last_reviewed_on date,
    -- The student's own date when the card was added (for the 5-new-cards-a-day cap).
    created_on date not null,
    created_at timestamptz not null default now(),
    unique (user_id, front)
);
create index vocab_cards_due on public.vocab_cards (user_id, due_on);

alter table public.vocab_words enable row level security;
alter table public.vocab_cards enable row level security;
revoke all on public.vocab_words, public.vocab_cards from anon, authenticated;

-- Adds today's new cards: Writing fixes first (they are personal), then bank words.
-- At most 5 new cards a day, and 20 in total on the free plan.
create function public.top_up_vocab_cards(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    today date := public.user_today(p_user);
    pro boolean := coalesce((select plan_status = 'pro' from public.users where id = p_user), false);
    total int;
    room int;
begin
    select count(*) into total from public.vocab_cards where user_id = p_user;
    room := 5 - (select count(*) from public.vocab_cards where user_id = p_user and created_on = today);
    if not pro then
        room := least(room, 20 - total);
    end if;
    if room <= 0 then
        return;
    end if;

    with fixes as (
        select distinct on (lower(trim(e ->> 'corrected_segment')))
            trim(e ->> 'corrected_segment') as front,
            coalesce(nullif(trim(e ->> 'explanation'), ''), 'A more precise word for your essay.') as meaning,
            'You wrote "' || trim(e ->> 'original_segment') || '"' as note,
            a.created_at
        from public.user_attempts a,
             jsonb_array_elements(coalesce(a.ai_feedback_json -> 'line_by_line_errors', '[]'::jsonb)) e
        where a.user_id = p_user and a.module = 'writing'
          and (e ->> 'error_category') ilike 'vocab%'
          and length(trim(coalesce(e ->> 'corrected_segment', ''))) between 2 and 40
        order by lower(trim(e ->> 'corrected_segment')), a.created_at desc
    ), ins as (
        insert into public.vocab_cards (user_id, front, meaning, note, source, due_on, created_on)
        select p_user, f.front, f.meaning, f.note, 'writing', today, today
        from fixes f
        where not exists (select 1 from public.vocab_cards c where c.user_id = p_user and lower(c.front) = lower(f.front))
        order by f.created_at desc
        limit room
        on conflict (user_id, front) do nothing
        returning 1
    )
    select room - count(*) into room from ins;

    if room > 0 then
        insert into public.vocab_cards (user_id, word_id, front, part_of_speech, meaning, example, source, due_on, created_on)
        select p_user, w.id, w.word, w.part_of_speech, w.meaning, w.example, 'bank', today, today
        from public.vocab_words w
        where not exists (select 1 from public.vocab_cards c where c.user_id = p_user and (c.word_id = w.id or lower(c.front) = lower(w.word)))
        order by w.order_index
        limit room
        on conflict (user_id, front) do nothing;
    end if;
end;
$$;
revoke execute on function public.top_up_vocab_cards(uuid) from public, anon, authenticated;

-- Today's review: tops up new cards, then returns up to 15 cards that are due.
create function public.get_vocab_review()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    today date;
begin
    if uid is null then
        raise exception 'not signed in';
    end if;
    today := public.user_today(uid);
    perform public.top_up_vocab_cards(uid);
    return jsonb_build_object(
        'cards', coalesce((
            select jsonb_agg(jsonb_build_object(
                'id', c.id, 'front', c.front, 'part_of_speech', c.part_of_speech, 'meaning', c.meaning,
                'example', c.example, 'note', c.note, 'source', c.source, 'created_at', c.created_at,
                'reps', c.reps) order by c.due_on, c.created_at)
            from (select * from public.vocab_cards
                  where user_id = uid and due_on <= today
                  order by due_on, created_at limit 15) c), '[]'::jsonb),
        'due_total', (select count(*) from public.vocab_cards where user_id = uid and due_on <= today),
        'reviewed_today', (select count(*) from public.vocab_cards where user_id = uid and last_reviewed_on = today),
        'card_count', (select count(*) from public.vocab_cards where user_id = uid),
        'card_limit', case when coalesce((select plan_status = 'pro' from public.users where id = uid), false) then null else 20 end);
end;
$$;

-- One answer. "I knew it" spaces the card out (1, 3, then interval x ease days);
-- "Not yet" brings it back tomorrow and makes it come round more often.
create function public.review_vocab_card(p_card uuid, p_knew boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    c public.vocab_cards;
    today date;
    next_interval int;
    next_ease numeric;
begin
    if uid is null then
        raise exception 'not signed in';
    end if;
    select * into c from public.vocab_cards where id = p_card and user_id = uid for update;
    if not found then
        raise exception 'unknown card';
    end if;
    today := public.user_today(uid);
    if p_knew then
        next_interval := case when c.reps = 0 then 1 when c.reps = 1 then 3
                              else greatest(c.interval_days + 1, round(c.interval_days * c.ease)::int) end;
        next_ease := least(3.0, c.ease + 0.1);
        update public.vocab_cards set reps = c.reps + 1, interval_days = next_interval, ease = next_ease,
            due_on = today + next_interval, last_reviewed_on = today where id = c.id;
    else
        next_interval := 1;
        next_ease := greatest(1.3, c.ease - 0.2);
        update public.vocab_cards set reps = 0, interval_days = 1, ease = next_ease,
            due_on = today + 1, last_reviewed_on = today where id = c.id;
    end if;
    return jsonb_build_object('due_on', today + next_interval, 'interval_days', next_interval);
end;
$$;

-- Recounts today's roadmap after a step was ticked by something other than an attempt.
create function public.recount_roadmap(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
    update public.daily_roadmap set
        completed_count = (case when (task_1_json ->> 'done')::boolean then 1 else 0 end)
                        + (case when (task_2_json ->> 'done')::boolean then 1 else 0 end)
                        + (case when (task_3_json ->> 'done')::boolean then 1 else 0 end)
    where id = p_id;
    update public.daily_roadmap set is_completed = completed_count = 3 where id = p_id;
$$;
revoke execute on function public.recount_roadmap(uuid) from public, anon, authenticated;

-- A finished review ticks today's vocabulary step (it needs at least one card reviewed today).
create function public.finish_vocab_review()
returns jsonb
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
        raise exception 'not signed in';
    end if;
    today := public.user_today(uid);
    if not exists (select 1 from public.vocab_cards where user_id = uid and last_reviewed_on = today) then
        raise exception 'review a card first';
    end if;
    select * into r from public.daily_roadmap where user_id = uid and roadmap_date = today for update;
    if found and r.task_3_json ->> 'kind' = 'vocab' and not coalesce((r.task_3_json ->> 'done')::boolean, false) then
        update public.daily_roadmap set task_3_json = jsonb_set(task_3_json, '{done}', 'true') where id = r.id;
        perform public.recount_roadmap(r.id);
    end if;
    return jsonb_build_object('ticked', found);
end;
$$;

-- "Not today? Swap a step": rebuilds one unfinished step with another task of the same kind,
-- once per step per day.
create function public.swap_roadmap_task(p_slot int)
returns public.daily_roadmap
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    today date;
    r public.daily_roadmap;
    task jsonb;
    fresh jsonb;
    tries int := 0;
begin
    if uid is null then
        raise exception 'not signed in';
    end if;
    if p_slot not between 1 and 3 then
        raise exception 'unknown step';
    end if;
    today := public.user_today(uid);
    select * into r from public.daily_roadmap where user_id = uid and roadmap_date = today for update;
    if not found then
        raise exception 'no roadmap today';
    end if;
    task := case p_slot when 1 then r.task_1_json when 2 then r.task_2_json else r.task_3_json end;
    if coalesce((task ->> 'done')::boolean, false) then
        raise exception 'step already done';
    end if;
    if coalesce((task ->> 'swapped')::boolean, false) then
        raise exception 'already swapped';
    end if;
    loop
        fresh := public.build_roadmap_task(uid, coalesce(task ->> 'kind', case p_slot when 1 then 'micro' when 2 then 'active' else 'vocab' end), today);
        tries := tries + 1;
        exit when fresh ->> 'test_id' is distinct from task ->> 'test_id' or tries >= 5;
    end loop;
    fresh := fresh || '{"swapped": true}'::jsonb;
    if p_slot = 1 then
        update public.daily_roadmap set task_1_json = fresh where id = r.id returning * into r;
    elsif p_slot = 2 then
        update public.daily_roadmap set task_2_json = fresh where id = r.id returning * into r;
    else
        update public.daily_roadmap set task_3_json = fresh where id = r.id returning * into r;
    end if;
    return r;
end;
$$;

revoke execute on function public.get_vocab_review() from public, anon;
revoke execute on function public.review_vocab_card(uuid, boolean) from public, anon;
revoke execute on function public.finish_vocab_review() from public, anon;
revoke execute on function public.swap_roadmap_task(int) from public, anon;
grant execute on function public.get_vocab_review() to authenticated;
grant execute on function public.review_vocab_card(uuid, boolean) to authenticated;
grant execute on function public.finish_vocab_review() to authenticated;
grant execute on function public.swap_roadmap_task(int) to authenticated;
