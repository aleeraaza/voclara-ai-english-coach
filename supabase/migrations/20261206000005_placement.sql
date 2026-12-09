-- Quick level check (onboarding): a 10-question adaptive placement.
--   * placement_items holds the questions AND answers; the app can't read it. Questions
--     come out one at a time through next_placement_item() without the answer.
--   * check_placement_answer() records each answer and returns right/wrong + why, which
--     gives the instant feedback. finish_placement() computes the estimate from the
--     recorded answers only, so the client can't claim a band.
--   * Staircase: start at level 3; a right answer moves up one level, a wrong one down.
--     Estimate = average over the last 6 answers of (level + 0.5 if right, - 0.5 if wrong),
--     band = 3.5 + estimate, snapped down to a half band (level 3 ≈ 6.5).

create table public.placement_items (
    id text primary key,
    level int not null check (level between 1 and 5),
    kind text not null check (kind in ('vocab', 'grammar', 'reading', 'listening')),
    module text not null check (module in ('reading', 'listening', 'writing', 'speaking')),
    skill_tag text not null,
    prompt text not null,
    body text,
    audio_text text,
    options jsonb not null,
    answer text not null,
    explanation text not null,
    sort_order int not null default 0
);

create table public.placement_answers (
    user_id uuid not null references public.users (id) on delete cascade,
    item_id text not null references public.placement_items (id) on delete cascade,
    position int not null,
    level int not null,
    correct boolean not null,
    answer text not null,
    created_at timestamptz not null default now(),
    primary key (user_id, item_id)
);

alter table public.placement_items enable row level security;
alter table public.placement_answers enable row level security;
revoke all on public.placement_items, public.placement_answers from anon, authenticated;

-- Written only by finish_placement(); readable through the users select grant.
alter table public.users
    add column placement_band numeric(2, 1) check (placement_band between 4.0 and 9.0),
    add column placement_completed_at timestamptz;

create function public.placement_question_count()
returns int
language sql
immutable
as $$ select 10 $$;

-- The next question for the signed-in user, or null when all 10 are answered.
create function public.next_placement_item()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    answered int;
    last_level int;
    last_correct boolean;
    last_kind text;
    target int;
    pick public.placement_items;
begin
    if uid is null then
        raise exception 'not signed in';
    end if;
    select count(*) into answered from public.placement_answers where user_id = uid;
    if answered >= public.placement_question_count() then
        return null;
    end if;

    select a.level, a.correct, i.kind into last_level, last_correct, last_kind
        from public.placement_answers a join public.placement_items i on i.id = a.item_id
        where a.user_id = uid order by a.position desc limit 1;
    target := case when last_level is null then 3
        else greatest(1, least(5, last_level + case when last_correct then 1 else -1 end)) end;

    -- Nearest level first, then a different kind from the last question, then the kind
    -- asked least so far, so the 10 questions mix vocab, grammar, reading and listening.
    select i.* into pick from public.placement_items i
        where not exists (select 1 from public.placement_answers a where a.user_id = uid and a.item_id = i.id)
        order by abs(i.level - target),
            i.kind = last_kind,
            (select count(*) from public.placement_answers a join public.placement_items x on x.id = a.item_id
                where a.user_id = uid and x.kind = i.kind),
            random()
        limit 1;
    if pick.id is null then
        return null;
    end if;

    return jsonb_build_object(
        'id', pick.id, 'kind', pick.kind, 'prompt', pick.prompt, 'body', pick.body,
        'audio_text', pick.audio_text, 'options', pick.options,
        'number', answered + 1, 'total', public.placement_question_count());
end;
$$;

-- Starts (or restarts) the check: clears earlier answers and returns the first question.
create function public.start_placement()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
    if auth.uid() is null then
        raise exception 'not signed in';
    end if;
    delete from public.placement_answers where user_id = auth.uid();
    return public.next_placement_item();
end;
$$;

-- Records one answer and says whether it was right. Answering the same item twice
-- returns the first result instead of changing it.
create function public.check_placement_answer(p_item text, p_answer text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    item public.placement_items;
    prev public.placement_answers;
    answered int;
    is_right boolean;
begin
    if uid is null then
        raise exception 'not signed in';
    end if;
    select * into item from public.placement_items where id = p_item;
    if not found then
        raise exception 'unknown question';
    end if;

    select * into prev from public.placement_answers where user_id = uid and item_id = p_item;
    if found then
        is_right := prev.correct;
    else
        select count(*) into answered from public.placement_answers where user_id = uid;
        if answered >= public.placement_question_count() then
            raise exception 'placement already finished';
        end if;
        is_right := upper(trim(coalesce(p_answer, ''))) = upper(item.answer);
        insert into public.placement_answers (user_id, item_id, position, level, correct, answer)
            values (uid, p_item, answered + 1, item.level, is_right, coalesce(p_answer, ''));
    end if;

    return jsonb_build_object('correct', is_right, 'answer', item.answer, 'explanation', item.explanation);
end;
$$;

-- Turns the recorded answers into a band range, saves it on the profile and (the first
-- time only) feeds the mistakes into the weakness tracker so the first roadmap is personal.
create function public.finish_placement()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    answered int;
    right_count int;
    estimate numeric;
    band_low numeric;
    first_time boolean;
    weak text[];
    r record;
begin
    if uid is null then
        raise exception 'not signed in';
    end if;
    select count(*), count(*) filter (where correct) into answered, right_count
        from public.placement_answers where user_id = uid;
    if answered < 5 then
        raise exception 'answer at least 5 questions first';
    end if;

    select avg(level + case when correct then 0.5 else -0.5 end) into estimate from (
        select level, correct from public.placement_answers
        where user_id = uid order by position desc limit 6) last_six;
    band_low := round(greatest(4.0, least(8.5, floor((3.5 + estimate) * 2) / 2)), 1);

    select placement_completed_at is null into first_time from public.users where id = uid;
    update public.users set placement_band = band_low, placement_completed_at = now() where id = uid;

    if first_time then
        for r in
            select i.module, i.skill_tag, count(*) as tries, count(*) filter (where not a.correct) as wrong
            from public.placement_answers a join public.placement_items i on i.id = a.item_id
            where a.user_id = uid group by i.module, i.skill_tag
        loop
            perform public.record_weakness(uid, r.module, r.skill_tag, r.tries::int, r.wrong::int);
        end loop;
    end if;

    select coalesce(array_agg(skill_tag), '{}') into weak from (
        select i.skill_tag from public.placement_answers a join public.placement_items i on i.id = a.item_id
        where a.user_id = uid and not a.correct
        group by i.skill_tag order by count(*) desc, min(a.position) limit 2) w;

    return jsonb_build_object(
        'band_low', band_low, 'band_high', least(9.0, band_low + 0.5),
        'correct', right_count, 'total', answered, 'weak_tags', to_jsonb(weak));
end;
$$;

revoke execute on function public.next_placement_item() from public, anon;
revoke execute on function public.start_placement() from public, anon;
revoke execute on function public.check_placement_answer(text, text) from public, anon;
revoke execute on function public.finish_placement() from public, anon;
grant execute on function public.next_placement_item() to authenticated;
grant execute on function public.start_placement() to authenticated;
grant execute on function public.check_placement_answer(text, text) to authenticated;
grant execute on function public.finish_placement() to authenticated;
