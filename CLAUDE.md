# IELTS Prep Engine: project rules for AI assistants

## What this is
An Android-first IELTS-style practice app for students in any country: all four
skills, practice with diagnosis (proof sentences, audio replays), AI-graded Writing and
Speaking, a weakness tracker and a daily 3-task roadmap. The source of truth for features,
screens, schema and prompts is the PRD:
"IELTS Preparation Android App - Product Requirements & Technical Documentation (PRD).docx",
updated by docs/PREMIUM_PLAN.md (the current roadmap: design first, then features).
Screen designs: the "Bento" canvas (Round 4 · App design) described in PREMIUM_PLAN.md Phase 0.

## Layout
- apps/mobile: Expo SDK 58 (React Native 0.88), TypeScript strict, Expo Router.
  Routes in src/app, logic in src/lib, stores in src/store, shared UI in src/components.
  Read apps/mobile/AGENTS.md: always `npx expo install`, check the versioned Expo docs,
  never edit the generated android/ ios/ folders.
- supabase: Postgres migrations, auth config (config.jsonc), email templates, and Deno
  Edge Functions (evaluate-writing, evaluate-speaking, speaking-followups for dynamic Part 3, ...).

## Stack (PRD 7.1)
- Mobile: Expo Router, NativeWind v4 (Tailwind 3), Zustand (client state),
  TanStack Query v5 (server data), expo-audio, supabase-js.
- Backend: Supabase (Postgres + RLS, Auth, Storage, Edge Functions). No other server.
- Grading: Gemini (writing, speaking content) + Azure Speech pronunciation (speaking).
- Builds: EAS (`npx eas-cli@latest build -p android --profile preview`).
- Payments: RevenueCat + Google Play (local store prices), then the App Store. Per-country
  web checkouts issuing access keys only where demand shows (no country UI in the app).

## Rules
- Security model: the app only reads its own rows and edits its own goal columns
  (column grants in the migrations). Scores, attempts, weakness rows, credits and
  plan_status are written only by Edge Functions with the service role. Never loosen this.
- tests_bank answers_json / explanations_json never reach the app; marking is server-side.
- The model only judges. Snap criteria to half bands and compute the overall band in
  supabase/functions/_shared/band.ts (PRD 10.3). Never ask the model for overall_band.
- Grader prompts live in supabase/functions/_shared/prompts with a version string that is
  saved on every attempt (user_attempts.prompt_version). Bump it when the text changes.
- Model names and providers come from env (GEMINI_MODEL, GRADER_PROVIDER), never code.
  GRADER_PROVIDER=fake is free and deterministic: use it for development and tests.
- Never log essays or transcripts. Never keep raw speaking audio longer than 30 days.
- English only (simple English for everyone, any country). explanation_lang is locked to 'en'
  (migration 20261210000001); grader prompts never assume the student's first language.
- UI text goes through i18n: `const { t } = useTranslation()` with keys in src/i18n/en.ts
  (type-checked). The tab screens are on it; move other screens over when you touch them.
- Motion and haptics only through src/lib/motion.ts (springs, haptic, usePressScale); use
  Skeleton/SkeletonTile/SkeletonPage instead of "Loading..." text.
- Say "IELTS-style practice"; never claim affiliation with IELTS, British Council or IDP.
- UI ("Bento"): grey canvas (bg-surface) with white tiles (Card/Tile, radius 24, no borders),
  a black pill (Button primary) for the one next step per screen, Pip blue (brand,
  brand-soft, brand-text) for "your focus", the yellow marker for proof sentences, Outfit
  for all text. Tab screens use the canvas; focus screens (lessons, tests, reviews, auth,
  onboarding) pass tone="paper" to <Screen> for a white page. Colours and fonts only through
  Tailwind theme names; raw values live only in src/theme/tokens.ts, tailwind.config.js and
  the light defaults in global.css. lime/orange/purple are legacy aliases: don't use them in
  new code. Build screens from src/components (ui.tsx, Mascot, InkDots). Light mode only.
  Keep src/theme/tokens.test.ts (AA contrast) passing.
- Navigation: tabs Today, Learn, Practice, Progress in a floating bar;
  Profile opens from the avatar on Today.
- The mascot is Bun the bunny (src/components/Mascot.tsx, moods in PREMIUM_PLAN.md 1.3):
  milk-white, soft periwinkle outline, a Pip-blue "9 Bands" headband (off when wearing headphones), one folded ear, short mitten paws
  with no arms. Bun is gender neutral (no bows, lashes or other gendered cues). MascotSide is the side view used
  for hopping. Bun never sits beside
  band scores. Change the artwork there only, then copy the idle pose into assets/bun.svg
  (/mascot-lab?art=white&mood=idle) and run `node scripts/mascot-art.mjs` in apps/mobile
  for the icons and splash.
- shadcn: controls are React Native Reusables (shadcn/ui for React Native) in
  src/components/shadcn, added with `npx @react-native-reusables/cli@latest add <name> --yes`
  (components.json). Their theme names (primary, background, border ...) are mapped onto
  the Bento tokens in tailwind.config.js. Screens use the wrappers in src/components/ui.tsx.
- Web/tablet layout: every screen passes a `width` to `<Screen>` ("auth" | "form" | "wide",
  src/components/layout.tsx). "auth" shows the brand panel beside the form at 1024px+; tab
  screens get a left sidebar instead of the floating pill at 1024px+. Never let content
  stretch full width on desktop.
- Secrets: apps/mobile/.env.local and supabase/.env (both git-ignored). Only public client
  keys may be EXPO_PUBLIC_*: the Supabase URL and anon key, RevenueCat's public Android SDK
  key (EXPO_PUBLIC_REVENUECAT_ANDROID_KEY), the Sentry DSN (EXPO_PUBLIC_SENTRY_DSN, crash
  reports, off when unset: src/lib/crash.ts) and the access-key page URL.
- Bands shown in the app come only from src/lib/bands.ts: drills never count, the overall
  estimate waits for all 4 skills, and little data shows as a range ("6.0–6.5").
- Examiner Review (human marking): markers are rows in public.examiners and work only
  through the examiner_* RPCs, which never show the student or the AI marks. Never loosen this.
- Pro: writing marking is unlimited; speaking always uses checks (topped up to 20 when Pro
  starts or renews). Paywall copy must match this.

## Checks before finishing
- Mobile (in apps/mobile): `npm run typecheck && npm test && npx expo lint`
- Functions (repo root): `npx deno test supabase/functions/_shared` and
  `npx deno check supabase/functions/*/index.ts`
- Schema changes: add a new file in supabase/migrations (never edit an applied one).
- Integration (local stack only, fake grader): see the header of supabase/tests/integration.test.ts.

## Local dev (Windows)
- Local Supabase needs Docker Desktop running: `npx supabase start` (prints the local URL
  and anon key for apps/mobile/.env.local), `npx supabase functions serve`.
- Web preview: `npx expo start --web --port 8081` in apps/mobile (launch config "mobile-web").
- Android native builds need Git Bash ahead of WSL's bash on PATH:
  `$env:Path = "C:\Program Files\Git\bin;$env:Path"`. Emulator AVD: Pixel_4_API_35.

## Build order (PRD 8.1)
1. Sprint 1 (done): auth (email/password, 6-digit email codes, Google), onboarding, 4 tabs.
2. Sprint 2 (done): band check, Listening (device TTS, plays once) and Reading engines,
   server-side marking (submit_objective_attempt), proof highlights, original content.
3. Sprint 3 (done): writing editor (no autocorrect/paste) + 4-criteria report.
4. Sprint 4 (done): speaking Parts 1-3, private storage upload, evaluate-speaking (Gemini hears
   the audio, then grades; Azure pronunciation can replace the listening step later).
5. Sprint 5 (done in code): daily roadmap, streaks, mock exam, progress, access keys,
   RevenueCat webhook. Store billing needs Play Console + RevenueCat + an EAS build.

## Content
- Tests live in supabase/content/*.mjs (original writing only, never copied IELTS papers).
  `node supabase/content/build-seed.mjs` validates them (every proof must appear in its
  passage or transcript line) and regenerates the seed migration. Layouts (matching, word-box
  summary, flow-chart, map/plan, diagram, table) are `groups` in a set; see apps/mobile/src/lib/questionGroups.ts. After content is applied
  to the hosted project, put new content in a NEW migration: `--out <new file>.sql` (the
  seed upserts by slug; build-lessons.mjs takes --out too).
- Listening and Speaking-examiner audio: `node supabase/content/build-audio.mjs` (dry run: voices and character
  counts), then `--voices`, `--render` (Azure key in supabase/.env), `--upload --env <file>`
  and `--sql <new migration>`. Files go to the private listening-audio bucket; once a test
  has audio_json the app plays it and get_test stops sending the transcript. Rendered MP3s
  (supabase/content/audio/) are git-ignored; audio-manifest.json is committed. Changing a
  script line changes its hash: re-render, re-upload and write a new --sql migration.
- Lessons live in supabase/content/lessons.mjs (6 steps each, 3 Try items marked on the
  server, one free lesson per area). `node supabase/content/build-lessons.mjs` validates
  them (every weakness tag in src/lib/tags.ts needs a lesson) and regenerates
  20261211000002_seed_lessons.sql. Lessons are read only through RPCs, never the tables.
- Model answers live in supabase/content/models.mjs (one per Writing prompt and Speaking set;
  notes must quote the answer). `node supabase/content/build-models.mjs --out <new>.sql`
  validates them and writes a migration; the app reads them only through get_model_answer.
- Vocabulary words live in supabase/content/vocab.mjs; `node supabase/content/build-vocab.mjs`
  validates them; it regenerated 20261212000002_seed_vocab.sql, which is now applied, so
  write changes with `--out <new file>.sql`. Cards, spacing, the free
  20-card cap and the session's vocabulary tick are server-side (vocab_srs migration).
- tests_bank.purpose: practice | diagnostic | drill | mock. Free plan: is_free practice sets,
  the band check and drills; writing/speaking are metered by credits; mock sets need Pro.

## I am learning
Explain non-obvious TypeScript, React or SQL fixes in 2-3 lines.
