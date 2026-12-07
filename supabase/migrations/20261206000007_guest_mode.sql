-- Guest mode ("try before sign-up"). "Get Started" creates an anonymous Supabase user, so
-- onboarding, the quick level check and Reading/Listening practice work before any email.
-- "Save your progress" adds an email or Google to the SAME user (no data copied).
-- Guests can't spend anything: AI grading is refused in the Edge Functions
-- (requireFullAccount), and access keys and mocks are refused here.

-- True when the caller's token is an anonymous (guest) session.
create function public.is_guest()
returns boolean
language sql
stable
as $$
    select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
$$;

create or replace function public.redeem_access_key(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    k public.access_keys;
begin
    if uid is null then
        raise exception 'not signed in' using errcode = '28000';
    end if;
    if public.is_guest() then
        return jsonb_build_object('ok', false, 'error', 'account_required');
    end if;
    select * into k from public.access_keys where code = upper(btrim(p_code)) for update;
    if not found then
        return jsonb_build_object('ok', false, 'error', 'invalid');
    end if;
    if k.redeemed_at is not null then
        return jsonb_build_object('ok', false, 'error', 'used');
    end if;
    update public.access_keys set redeemed_by = uid, redeemed_at = now() where code = k.code;
    perform public.grant_product(uid, k.product, 'access_key', k.code);
    return jsonb_build_object('ok', true, 'product', k.product);
end;
$$;

create or replace function public.start_mock()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    id uuid;
begin
    if public.is_guest() then
        raise exception 'account_required' using errcode = '42501';
    end if;
    insert into public.mock_sessions (user_id) values (auth.uid()) returning mock_sessions.id into id;
    return id;
end;
$$;

-- Guests who never saved their progress are deleted after 30 days (their rows cascade).
create function public.delete_stale_guests()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
    n int;
begin
    delete from auth.users where is_anonymous and created_at < now() - interval '30 days';
    get diagnostics n = row_count;
    return n;
end;
$$;
revoke execute on function public.delete_stale_guests() from public, anon, authenticated;

-- Run it nightly with pg_cron where the extension is available (it is on Supabase).
do $$
begin
    if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
        create extension if not exists pg_cron;
        perform cron.schedule('delete-stale-guests', '17 3 * * *', 'select public.delete_stale_guests()');
    end if;
end;
$$;
