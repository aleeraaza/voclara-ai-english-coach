-- English only (PREMIUM_PLAN.md "Global audience", decided 2026-12-09).
-- Explanations are simple English for everyone, so the ur_hi setting goes away. The column
-- stays (set to 'en' and locked) so app builds already installed keep working; a later
-- migration can drop it once no build selects it.
update public.users set explanation_lang = 'en' where explanation_lang <> 'en';

alter table public.users drop constraint if exists users_explanation_lang_check;
alter table public.users add constraint users_explanation_lang_check check (explanation_lang = 'en');

-- The update grant stays on purpose: installed builds still send explanation_lang = 'en'
-- during onboarding, and revoking the column would make their whole save fail. The check
-- above already stops anything but 'en'.

-- An installed build may still send 'ur_hi' from its old onboarding. Turn it into 'en'
-- instead of failing the whole save (BEFORE triggers run ahead of the check).
create or replace function public.force_english_explanations()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.explanation_lang := 'en';
  return new;
end;
$$;

drop trigger if exists users_english_only on public.users;
create trigger users_english_only
  before insert or update of explanation_lang on public.users
  for each row execute function public.force_english_explanations();
