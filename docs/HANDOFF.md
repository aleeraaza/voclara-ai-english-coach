# Handoff for the next Claude session (2026-12-13)

Read `CLAUDE.md` first (project rules), then `docs/PREMIUM_PLAN.md` (roadmap), then this.
Branch: `ali/v2-app` (pushed, clean). Latest commit: `3e575d9`.

## Where the project stands

All build phases (0–5) are done in code. **Phase 6, launch, is what's left**, plus the user's
own phone testing of the latest build.

The latest Android preview build (APK, pointed at the hosted project) finished on
2026-12-13: https://expo.dev/accounts/aliraza755/projects/ielts-prep-engine/builds/2e0cbb22-082d-49b7-94ee-29324f83aac2.
The user is testing it now. Expect a list of bugs from that test as the next request.

### Last few pieces of work (newest first)
- `fb2de1e`: **Pre-launch fixes.** Migrations 23 and 24 are on hosted.
  - **General Training Reading:** 3 original sets (`gt-*` slugs in `reading.mjs`). Seed
    migration 23.
  - **Daily plan follows the test type:** migration 24. GT students get GT or shared
    sets; Academic students never get GT-only sets.
  - **In-app review prompt:** `lib/review.ts`, asked after a finished day on a 3+ day streak.
  - **EAS Update:** `runtimeVersion` follows the app version; channels are `preview` and
    `production`. Publish JS fixes with `npx eas-cli@latest update --channel preview`.
  - **Sentry crash reports:** `lib/crash.ts`. They stay off until `EXPO_PUBLIC_SENTRY_DSN` is
    in the EAS env. The source-map plugin is not added. Privacy and Data safety updated.
  - **Web hosting:** `npm run export:web` writes `dist/`, with SPA rewrites in `public/` for
    Netlify, Cloudflare Pages or Vercel.
  - **Packages:** aligned to SDK 58 (`expo install --fix`).
  - **Placement:** `placement.mjs` and `build-placement.mjs` removed. The `evaluate-placement`
    function and the placement RPCs remain (hosted clean-up, ask first).
- **(uncommitted) Onboarding rebuild.** See `docs/ONBOARDING_PLAN.md` (Status). Migration 22
  is applied locally and on hosted. It needs a new EAS build to reach the phone.
- `3e575d9`: **One splash, a Pip app icon and a two-step onboarding.**
  - There's one native splash now (Pip on white, `assets/splash-icon.png`). It stays until the
    route guards settle (`_layout.tsx` calls `hideAsync`), then fades out.
    `components/AnimatedSplash.tsx` now draws only on the web.
  - New icon set made from Pip's own shapes: `icon.png`, the adaptive layers
    (background `#EEF0FF`) and `favicon.png`.
  - Onboarding is two steps: the goal, then the daily plan. The old placement "quick check"
    (it used the phone's TTS voice) is deleted: `features/placement/*` and `lib/placement.ts`.
    Home's free band check, which has recorded voices, is the only level test now. The
    server function `evaluate-placement` is still deployed but nothing calls it; it can be
    removed later.
  - The onboarding text is on i18n (the `onboarding.*` keys).
- `abdd99c`: Privacy Policy update (`lib/legal.ts`) and `docs/PLAY_DATA_SAFETY.md` (the draft
  Data safety answers). Gemini and OpenAI are both on paid tiers, so the policy says they
  don't train on student data.
- `3870eb7`: accessibility code pass (`lib/a11y.ts`). Still to do: a TalkBack run on a
  device.
- `46d9bde`: funnel analytics (migration 21) and the Examiner Review section on the paywall.
- `9716a2d`: Examiner Review, which is blind human marking (migration 20).
- Before that: the full-length mock exam (Listening 4 parts, Reading 3 passages, Writing
  Task 1 + Task 2, Speaking), mock audio, offline practice and lessons, model answers.

### Deferred on purpose
- **5.4 Azure pronunciation scoring.** The user chose to defer it. The Azure REST API takes
  at most 30 s of 16 kHz WAV/OGG per request, so it needs chunking or transcoding first.

## Hosted state (Supabase project ref `apyjlyidanmcmtmhpepp`)
- Migrations are applied through `20261216000024_roadmap_test_type.sql` (22–24 pushed 2026-12-13). A schema change goes in a NEW
  migration file.
- 7 Edge Functions are ACTIVE: evaluate-writing, evaluate-speaking, speaking-followups,
  evaluate-placement (unused), delete-account, cleanup-audio, revenuecat-webhook.
- The grading secrets were checked on 2026-12-13 with free list calls, and all returned 200:
  - `GRADER_PROVIDER` is `gemini` (Speaking).
  - `GRADER_PROVIDER_WRITING` is `openai`.
  - `GEMINI_API_KEY`, `OPENAI_API_KEY` and `AZURE_SPEECH_KEY`/`AZURE_SPEECH_REGION` are set.
  - The local `supabase/.env*` copies match hosted.
- Cron jobs `cleanup-speaking-audio` and `delete-stale-guests` are active.
- One redeemed `DEVTEST-` pro_month key is still on hosted. **Ask the user before deleting
  it.** They haven't approved that yet.
- EAS `preview` environment: `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY`, the
  same values as `apps/mobile/.env.local`.
- There's no RevenueCat key yet, so in-app purchase doesn't work in builds. Access keys do.

## What's left (Phase 6 and production)
1. **Fix whatever the user finds on the phone** in the new build.
2. **RevenueCat + Play billing.**
   - Create the products in Play Console and RevenueCat.
   - Add `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` to the EAS env, and set the webhook secret.
3. **Production EAS build:** `npx eas-cli@latest build -p android --profile production`
   (app-bundle). Then add the Play App Signing SHA-1 to the Google OAuth client.
4. **Publish the Google OAuth consent screen.**
5. **Play listing.**
   - Screenshots of the new design.
   - The privacy policy URL. Host the web export: it's an SPA, so every path must rewrite
     to `index.html`. `/privacy`, `/terms` and `/delete-data` render when signed out.
   - The Data safety form (from `docs/PLAY_DATA_SAFETY.md`).
   - The line "IELTS-style practice, not affiliated with IELTS, the British Council or IDP".
6. **TalkBack run** on a device build.
7. **Optional clean-up:**
   - Remove the unused `evaluate-placement` function from the repo and hosted (ask first).
   - Delete the DEVTEST key (ask first).

## How the user works (from memory and past sessions)
- Solo web developer, new to mobile, on a small budget. Correct their instructions when
  they're wrong, and explain non-obvious TS/React/SQL fixes in 2–3 lines.
- "Build first, test later": don't ask them to phone-test each piece. Verify for free
  yourself with tsc, jest, lint, the deno tests, the web preview or the emulator.
- **No paid test runs.** Use `GRADER_PROVIDER=fake` locally. The user runs live and paid
  checks themselves.
- Ask before commits, pushes, hosted migrations or deploys (`--yes` only after approval)
  and deletions. Hosted read-only queries: `npx supabase db query --linked --read-only "..."`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Never print secret values. To compare keys, compare SHA-256 hashes
  (`supabase secrets list` shows digests).

## Practical gotchas
- Web preview: `.claude/launch.json` has two entries. `mobile-web` (port 8081) uses
  **hosted**. `mobile-web-local` (port 8082) uses the local stack (needs Docker and
  `npx supabase start`). Use the local one for test accounts.
- Local test users (local DB only, password in your own session notes, not here):
  - `ui-check@example.com`: an examiner, with a returned review.
  - `onboard-check@example.com` and `onboard-check2@example.com`: fresh-onboarding checks.
  - Create more with the local admin API (service role from `npx supabase status -o env`)
    and `email_confirm: true`.
- If `npx eas-cli` fails with "Cannot find module", delete its folder under
  `%LOCALAPPDATA%\npm-cache\_npx\` and run it again.
- RN-web `Pressable` ignores a synthetic JS `.click()`. Click through the browser tool with
  refs from `find`.
- New routes need the dev server running so typed routes regenerate.
- App icons and splash come from `assets/bun.svg` (Bun's idle pose, copied from the
  mascot lab) via `node scripts/mascot-art.mjs`, rendered with headless Edge. There's no image library in the repo apart from jimp-compact.
- Checks before finishing: in `apps/mobile`, run
  `npm run typecheck && npm test && npx expo lint` (98 tests now). For the Edge Functions,
  run `npx deno test supabase/functions/_shared` and
  `npx deno check supabase/functions/*/index.ts` from the repo root.
