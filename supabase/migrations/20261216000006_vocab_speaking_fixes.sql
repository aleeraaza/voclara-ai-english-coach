-- Vocabulary (PREMIUM_PLAN.md 5.5): phrases fixed in the student's own Speaking reports
-- ("Say it like a Band 8 speaker") become cards too, beside Writing fixes. Personal fixes
-- still come first, newest first, before bank words; the daily and free caps are unchanged.

alter table public.vocab_cards drop constraint vocab_cards_source_check;
alter table public.vocab_cards add constraint vocab_cards_source_check check (source in ('bank', 'writing', 'speaking'));

-- Adds today's new cards: Writing and Speaking fixes first (they are personal), then bank words.
-- At most 5 new cards a day, and 20 in total on the free plan.
create or replace function public.top_up_vocab_cards(p_user uuid)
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

    with writing_fixes as (
        select
            trim(e ->> 'corrected_segment') as front,
            coalesce(nullif(trim(e ->> 'explanation'), ''), 'A more precise word for your essay.') as meaning,
            'You wrote "' || trim(e ->> 'original_segment') || '"' as note,
            'writing' as source,
            a.created_at
        from public.user_attempts a,
             jsonb_array_elements(coalesce(a.ai_feedback_json -> 'line_by_line_errors', '[]'::jsonb)) e
        where a.user_id = p_user and a.module = 'writing'
          and (e ->> 'error_category') ilike 'vocab%'
          and length(trim(coalesce(e ->> 'corrected_segment', ''))) between 2 and 40
    ), speaking_fixes as (
        -- "Say it like a Band 8 speaker": short upgrades only (a word or a phrase, not a sentence).
        select
            trim(e ->> 'natural_upgrade') as front,
            coalesce(nullif(trim(e ->> 'reason'), ''), 'A more natural way to say it.') as meaning,
            'You said "' || trim(e ->> 'spoken_phrase') || '"' as note,
            'speaking' as source,
            a.created_at
        from public.user_attempts a,
             jsonb_array_elements(coalesce(a.ai_feedback_json -> 'grammar_and_vocab_fixes', '[]'::jsonb)) e
        where a.user_id = p_user and a.module = 'speaking'
          and length(trim(coalesce(e ->> 'natural_upgrade', ''))) between 2 and 40
          and array_length(regexp_split_to_array(trim(e ->> 'natural_upgrade'), '\s+'), 1) <= 5
          and length(trim(coalesce(e ->> 'spoken_phrase', ''))) > 0
          and lower(trim(e ->> 'natural_upgrade')) <> lower(trim(e ->> 'spoken_phrase'))
    ), fixes as (
        select distinct on (lower(front)) front, meaning, note, source, created_at
        from (select * from writing_fixes union all select * from speaking_fixes) f
        order by lower(front), created_at desc
    ), ins as (
        insert into public.vocab_cards (user_id, front, meaning, note, source, due_on, created_on)
        select p_user, f.front, f.meaning, f.note, f.source, today, today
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
