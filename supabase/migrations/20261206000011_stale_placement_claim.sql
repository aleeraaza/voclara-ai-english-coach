-- The free quick-check sample is claimed before grading and released if grading fails.
-- If the Edge Function is stopped by the platform (150 s limit, out of memory) the release
-- never runs and the student would lose their one free sample. A claim older than 3 minutes
-- that never produced a Writing or Speaking band can only be such a leftover, so it can be
-- claimed again. (The function itself now gives up on the model after 45 s.)
create or replace function public.claim_placement_ai(p_user uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
    with claimed as (
        update public.users set placement_ai_at = now()
        where id = p_user
          and (placement_ai_at is null
               or (placement_ai_at < now() - interval '3 minutes'
                   and not coalesce(placement_skills ? 'writing' or placement_skills ? 'speaking', false)))
        returning 1)
    select exists (select 1 from claimed);
$$;

revoke execute on function public.claim_placement_ai(uuid) from public, anon, authenticated;
grant execute on function public.claim_placement_ai(uuid) to service_role;
