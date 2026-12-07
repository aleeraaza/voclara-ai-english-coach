-- Quick check, redesign v3:
--   1. Two sections: 5 Listening questions first, then 5 Reading questions (reading,
--      vocabulary and grammar), so the app's skill tabs fill one skill at a time.
--      Each section runs its own staircase, starting at level 2.
--   2. Harder, more honest bands: a skill band is 3.0 + the average of the last 3 answers
--      in that skill (level + 0.5 if right, - 0.5 if wrong), so a student must answer the
--      hardest questions right to see 8.0. (Before: 3.5 + the average of every answer.)
--   3. users.focus_skills: "What worries you most?" from onboarding (the app may write it).

alter table public.users
    add column if not exists focus_skills text[] not null default '{}'
        check (focus_skills <@ array['listening', 'reading', 'writing', 'speaking']);
grant update (focus_skills) on public.users to authenticated;

create or replace function public.placement_skill_band(p_user uuid, p_kinds text[])
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
    select case when count(*) < 2 then null else
        round(greatest(3.5, least(8.5, floor((3.0 + avg(s.level + case when s.correct then 0.5 else -0.5 end)) * 2) / 2)), 1)
    end
    from (
        select a.level, a.correct
        from public.placement_answers a join public.placement_items i on i.id = a.item_id
        where a.user_id = p_user and i.kind = any (p_kinds)
        order by a.position desc
        limit 3
    ) s;
$$;
revoke execute on function public.placement_skill_band(uuid, text[]) from public, anon, authenticated;

create or replace function public.next_placement_item()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    per_section constant int := 5;
    answered int;
    section text;
    kinds text[];
    in_section int;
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

    select count(*) into in_section
        from public.placement_answers a join public.placement_items i on i.id = a.item_id
        where a.user_id = uid and i.kind = 'listening';
    if in_section < per_section then
        section := 'listening';
        kinds := array['listening'];
    else
        section := 'reading';
        kinds := array['reading', 'vocab', 'grammar'];
        select count(*) into in_section
            from public.placement_answers a join public.placement_items i on i.id = a.item_id
            where a.user_id = uid and i.kind = any (kinds);
    end if;

    -- Each section climbs its own staircase, from level 2.
    select a.level, a.correct, i.kind into last_level, last_correct, last_kind
        from public.placement_answers a join public.placement_items i on i.id = a.item_id
        where a.user_id = uid and i.kind = any (kinds)
        order by a.position desc limit 1;
    target := case when last_level is null then 2
        else greatest(1, least(5, last_level + case when last_correct then 1 else -1 end)) end;

    -- Nearest level first, then (in Reading) a different kind from the last question and
    -- the kind asked least so far, so the section mixes reading, vocabulary and grammar.
    select i.* into pick from public.placement_items i
        where i.kind = any (kinds)
          and not exists (select 1 from public.placement_answers a where a.user_id = uid and a.item_id = i.id)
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
        'section', section, 'section_number', in_section + 1, 'section_total', per_section,
        'number', answered + 1, 'total', public.placement_question_count());
end;
$$;
revoke execute on function public.next_placement_item() from public, anon;
