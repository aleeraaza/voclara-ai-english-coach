-- Run the cleanup-audio Edge Function every night, so speaking recordings really are deleted
-- after 30 days (CLAUDE.md rule, promised in the Privacy Policy). Storage files can only be
-- removed through the Storage API, so pg_cron calls the function over HTTP with pg_net.
--
-- The function URL and CRON_SECRET are read from Supabase Vault at run time, so no secret
-- lives in this file. Add them once per project (Dashboard > SQL Editor):
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
--   select vault.create_secret('<the CRON_SECRET value>', 'cron_secret');
-- Until both exist the nightly job does nothing and logs a notice.

create or replace function public.call_cleanup_audio()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
    base_url text;
    secret text;
begin
    select decrypted_secret into base_url from vault.decrypted_secrets where name = 'project_url';
    select decrypted_secret into secret from vault.decrypted_secrets where name = 'cron_secret';
    if base_url is null or secret is null then
        raise notice 'cleanup-audio skipped: add project_url and cron_secret to Vault';
        return null;
    end if;
    return net.http_post(
        url := rtrim(base_url, '/') || '/functions/v1/cleanup-audio',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', secret),
        body := '{}'::jsonb,
        timeout_milliseconds := 60000
    );
end;
$$;
revoke execute on function public.call_cleanup_audio() from public, anon, authenticated;

do $$
begin
    if exists (select 1 from pg_available_extensions where name = 'pg_cron')
       and exists (select 1 from pg_available_extensions where name = 'pg_net') then
        create extension if not exists pg_net with schema extensions;
        create extension if not exists pg_cron;
        perform cron.schedule('cleanup-speaking-audio', '37 3 * * *', 'select public.call_cleanup_audio()');
    end if;
end;
$$;
