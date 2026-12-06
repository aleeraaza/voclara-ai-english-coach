# IELTS Prep Engine

Android-first IELTS-style practice app: Listening, Reading, AI-graded Writing and Speaking,
weakness tracking and a daily study roadmap. Not affiliated with IELTS, the British Council or IDP.

- `apps/mobile`: Expo (React Native) app, also runs on the web
- `supabase`: migrations, auth settings, Edge Functions, practice content

## Run it

1. Supabase backend, either:
   - **Hosted:** `npx supabase link --project-ref <ref>`, then `npx supabase db push --remote`.
   - **Local:** start Docker Desktop, then `npx supabase start` and `npx supabase functions serve`.
2. `apps/mobile/.env.local`: `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` (anon key).
   Optional: `EXPO_PUBLIC_ACCESS_KEY_URL` (your JazzCash/Easypaisa/UPI payment page).
3. Copy `supabase/.env.example` to `supabase/.env` and fill it in.
4. In `apps/mobile`: `npm install`, then `npx expo start` (press `a` for Android, `w` for web).

## Deploy to the hosted project

```powershell
npx supabase db push --remote
```

```powershell
npx supabase functions deploy evaluate-writing evaluate-speaking cleanup-audio revenuecat-webhook
```

```powershell
npx supabase secrets set --env-file supabase/.env
```

Set `GRADER_PROVIDER=gemini` in `supabase/.env` before the last command to use real grading.

### Daily audio cleanup (30-day rule)

In the Supabase dashboard, Integrations > Cron, add a daily job that POSTs to
`https://<ref>.supabase.co/functions/v1/cleanup-audio` with header `x-cron-secret: <CRON_SECRET>`.

### Access keys (JazzCash / Easypaisa / UPI)

In the SQL editor: `select * from public.create_access_keys('pro_month', 10);`
(products: `pro_month`, `pro_quarter`, `speaking_pack_10`). Give one key per payment.

## Checks

```powershell
cd apps/mobile; npm run typecheck; npm test; npx expo lint
```

```powershell
npx deno test supabase/functions/_shared; npx deno check supabase/functions/*/index.ts
```

```powershell
node supabase/content/build-seed.mjs --check
```

Integration tests (local stack only): see `supabase/tests/integration.test.ts`.
