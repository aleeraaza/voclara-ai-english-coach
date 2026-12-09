-- One starting band everywhere. The quick check showed three numbers for one student: the
-- staircase estimate (saved as placement_band, shown on Home), the per-skill bands on the
-- result card, and the AI Writing/Speaking bands, which never reached placement_band.
-- Now placement_band is the IELTS-style average (official_band) of the skills measured so
-- far: Listening + Reading after the questions, all four once Writing/Speaking are graded.

create or replace function public.finish_placement()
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
    listening numeric;
    reading numeric;
    skills jsonb;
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

    -- Listening from the listening items; Reading from reading, vocabulary and grammar.
    listening := coalesce(public.placement_skill_band(uid, array['listening']), band_low);
    reading := coalesce(public.placement_skill_band(uid, array['reading', 'vocab', 'grammar']), band_low);
    -- One number everywhere: the overall is the IELTS-style average of the skill bands.
    band_low := public.official_band(array[listening, reading]);

    select placement_completed_at is null into first_time from public.users where id = uid;
    update public.users set placement_band = band_low, placement_completed_at = now(),
        placement_skills = placement_skills || jsonb_build_object('listening', listening, 'reading', reading)
    where id = uid
    returning placement_skills into skills;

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
        'correct', right_count, 'total', answered, 'weak_tags', to_jsonb(weak), 'skills', skills);
end;
$$;

create or replace function public.save_placement_ai(p_user uuid, p_writing numeric, p_speaking numeric, p_weak jsonb, p_version text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    skills jsonb;
    w jsonb;
    measured numeric[];
begin
    update public.users set placement_skills = placement_skills
        || jsonb_strip_nulls(jsonb_build_object('writing', p_writing, 'speaking', p_speaking, 'prompt_version', p_version))
    where id = p_user
    returning placement_skills into skills;

    select array_agg((skills ->> k)::numeric) into measured
    from unnest(array['listening', 'reading', 'writing', 'speaking']) k
    where skills ? k;
    if measured is not null then
        update public.users set placement_band = public.official_band(measured) where id = p_user;
    end if;

    for w in select * from jsonb_array_elements(coalesce(p_weak, '[]'::jsonb)) loop
        perform public.record_weakness(p_user, w ->> 'module', w ->> 'tag', 1, 1);
    end loop;
    return skills;
end;
$$;
