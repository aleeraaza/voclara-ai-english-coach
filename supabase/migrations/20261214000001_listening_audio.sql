-- Recorded Listening audio (PREMIUM_PLAN.md 4.1). Each script line is rendered once by
-- supabase/content/build-audio.mjs (neural voices in several accents) and stored as an MP3
-- in the private "listening-audio" bucket under "<test slug>/". Nothing is synthesised at
-- runtime.
--
-- tests_bank.audio_json lists the lines in order: [{id, speaker, path, ms}], with no text.
-- Once a test has audio, get_test() stops sending the transcript (the student hears the
-- recording instead of reading it); the transcript comes back in the review as before.
-- Tests without audio keep the device text-to-speech fallback.

alter table public.tests_bank add column audio_json jsonb;

-- Private bucket: a student can read a test's files only when they can open that test,
-- or when they have an attempt on it (to replay a line in the review).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listening-audio', 'listening-audio', false, 5242880, array['audio/mpeg'])
on conflict (id) do nothing;

create function public.can_hear_test(p_user uuid, p_slug text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.tests_bank t
        where t.slug = p_slug and t.audio_json is not null
          and (public.can_open_test(p_user, t)
               or exists (select 1 from public.user_attempts a where a.user_id = p_user and a.test_id = t.id))
    );
$$;
revoke execute on function public.can_hear_test(uuid, text) from public, anon;
grant execute on function public.can_hear_test(uuid, text) to authenticated;

create policy "Students hear tests they can open" on storage.objects
    for select to authenticated
    using (bucket_id = 'listening-audio' and public.can_hear_test((select auth.uid()), (storage.foldername(name))[1]));

-- Same as before, plus the audio lines; the transcript is withheld once audio exists.
create or replace function public.get_test(p_test uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    t public.tests_bank;
    recorded boolean;
begin
    if auth.uid() is null then
        raise exception 'not signed in' using errcode = '28000';
    end if;
    select * into t from public.tests_bank where id = p_test;
    if not found then
        return null;
    end if;
    if not public.can_open_test(auth.uid(), t) then
        return jsonb_build_object('id', t.id, 'locked', true, 'title', t.title, 'module', t.module);
    end if;
    recorded := t.audio_json is not null or t.audio_url is not null;
    return jsonb_build_object(
        'locked', false,
        'id', t.id, 'slug', t.slug, 'module', t.module, 'purpose', t.purpose,
        'test_type', t.test_type, 'difficulty', t.difficulty, 'title', t.title,
        'passage_or_prompt', t.passage_or_prompt, 'audio_url', t.audio_url, 'image_url', t.image_url,
        'questions', t.questions_json, 'skill_tags', t.skill_tags, 'extra', t.extra_json,
        'time_limit_seconds', t.time_limit_seconds,
        'audio', coalesce(t.audio_json, '[]'::jsonb),
        -- Text-to-speech fallback: the script is needed to play the test at all.
        'transcript', case when t.module = 'listening' and not recorded then t.transcript_json else '[]'::jsonb end
    );
end;
$$;

-- The audio lines for the review screen (replay the line that held an answer).
create function public.get_test_audio(p_test uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(t.audio_json, '[]'::jsonb)
    from public.tests_bank t
    where t.id = p_test and public.can_hear_test(auth.uid(), t.slug);
$$;
revoke execute on function public.get_test_audio(uuid) from public, anon;
grant execute on function public.get_test_audio(uuid) to authenticated;
