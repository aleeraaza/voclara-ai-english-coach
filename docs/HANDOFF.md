# Handoff: Nine Bands (IELTS Prep Engine)

Read this first, then `CLAUDE.md` (project rules) and `apps/mobile/AGENTS.md` (Expo rules).
State as of 2026-12-09, branch `ali/v2-app`.

## What the app is
An Android-first, IELTS-style practice app for South Asia. It covers all four skills, gives
diagnosis with every result (proof sentences, audio replays), grades Writing and Speaking
with AI, keeps a weakness tracker, and sets a daily 3-task plan. It's light mode only, with
pure white pages.

- **Mobile:** `apps/mobile`. Expo SDK 58, Expo Router, NativeWind, Zustand, TanStack Query.
- **Backend:** `supabase`. Postgres with RLS, Auth, Storage, and Deno Edge Functions. There
  is no other server.
- **Grading:** Gemini, configured through env. `GRADER_PROVIDER=fake` is free and
  deterministic; use it for development and tests.
- **Design source:** the "IELTS Prep Engine — Design v2" canvas, page "Redesign v3 · clean"
  (24 light boards, r-01 to r-24).

## Built and working

### Auth
- Email and password sign-up with a 6-digit email code, plus forgot password.
- **Guest mode** ("Try it first, sign up later") signs the user in anonymously.
- **Save progress** attaches an email or Google to the same guest user, so no data has to
  be copied.
- Google sign-in code is done (`src/lib/auth.ts`). The provider still has to be turned on;
  see the section below.

### Onboarding
- Three intro slides, then sign-in.
- Goal step: test type, exam date, target band and worries. The worries are saved to
  `users.focus_skills`.
- The 4-skill quick check:
  - Listening: 5 items, as a staircase.
  - Reading, vocabulary and grammar: also staircase items.
  - A short writing paragraph.
  - 3 spoken answers in a chat with the mascot. The mascot speaks, and the words appear one
    by one.
- An "analysing" screen, then the result: a band range, a band per skill, and weak spots.
- A plan step: minutes per day, explanation language (en or ur_hi), and a reminder.

### Main tabs (bottom nav attached to the bottom; a sidebar at 1024px and wider)

| Tab | What it shows |
|---|---|
| Home | Band card (estimate and target), weekly bar, streak and freezes, today's 3-task plan |
| Practice | 2x2 skill tiles, then mock test, drills, band check and recent mistakes |
| Progress | Range chips, trend chart, skill bars, weak spots with a Drill button, history |
| Profile | Goal, weekly goal stepper, AI credits, invite, explanation language, reminder, subscription, legal links, log out and delete |

### Practice engines
- **Listening:** device text-to-speech that plays once.
- **Reading:** passage and questions toggle, plus question jumper chips.
- **Writing:** no autocorrect and no paste.
- **Speaking:** Parts 1 to 3 as a mascot chat, with a cue card for Part 2.
- Objective answers are marked on the server (`submit_objective_attempt`). The answer keys
  never reach the app.
- Reports:
  - Objective: proof highlights in the passage or transcript.
  - Writing: band ring, criteria grid, top fixes, and a Band 8 version.
  - Speaking: band ring and criteria.

### Other features
- Drills by weakness tag.
- Mock exam lobby.
- Streak freezes and weekly goal.
- Share result card (view-shot plus expo-sharing).
- Referral codes: both people get +1 speaking credit.
- Paywall with a PKR/INR toggle and access keys. The RevenueCat webhook function exists.

### Edge Functions
- `evaluate-writing`
- `evaluate-speaking`
- `evaluate-placement`: up to 3 recordings, then the essay
- `revenuecat-webhook`
- `delete-account`
- `cleanup-audio`: speaking audio is deleted after 30 days

### Content
Original content only, in `supabase/content/*.mjs`. `node supabase/content/build-seed.mjs`
validates it.

| Skill | Practice | Diagnostic | Mock |
|---|---|---|---|
| Listening | 4 | 1 | 1 |
| Reading | 4 | 1 | 1 |
| Writing + Speaking | 10 | 2 | 2 |

The quick check has its own bank of 40 placement items.

### Checks (all passing at handoff)
- In `apps/mobile`: `npm run typecheck && npm test && npx expo lint` (44 jest tests).
- From the repo root: `npx deno test supabase/functions/_shared` (23 tests) and
  `npx deno check supabase/functions/*/index.ts`.

## Not yet verified on a device
- The Writing editor, the Speaking test chat, and the Writing and Speaking reports. A guest
  can't take graded tests, so these were never walked through. Test them on a real account.
- The latest EAS preview build was started before the light-only change. Run a new build to
  see the white UI in dark-mode phones and the light-only splash:
  `npx eas-cli@latest build -p android --profile preview`.
  - If `npx` fails with "ECOMPROMISED Lock compromised", install `eas-cli` into a scratch
    folder with `npm i eas-cli` and run its `node_modules/.bin/eas`.

## The owner runs these (production commands)
- `npx supabase db push` applies new migrations.
- `npx supabase functions deploy <name>` deploys a function. `evaluate-placement` needs
  deploying for the 3-recording quick check.
- `npx supabase secrets set ...`: never paste secret values into chat.

## Remaining to build
1. **Google sign-in setup.** This is configuration, not code; see below.
2. **Store billing:**
   - Play Console app, RevenueCat project and products.
   - Add `react-native-purchases`.
   - Set `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`. That turns on `storeBillingEnabled` in
     `src/lib/purchases.ts`.
   - Point the RevenueCat webhook at the deployed function.
3. **Web payments:** JazzCash, Easypaisa and UPI checkout pages that issue access keys.
   Access-key redeeming already works.
4. **Azure pronunciation scoring for Speaking.** Today Gemini listens and grades; Azure is
   meant to replace the listening step.
5. **More content.** 4 practice sets per objective skill is thin for launch. Aim for 15+ per
   skill, plus more Writing Task 1 charts and Speaking cue cards.
6. **Production release:**
   - Production EAS build (`app-bundle`).
   - Play Store listing, privacy policy URL, data safety form.
   - Publish the Google OAuth consent screen.

## Worth improving
- **Report gating:** reports are fully shown after a credit is spent. Decide whether
  anything is Pro-only, and enforce that on the server, not just in the UI.
- **Empty states and errors** on slow networks, especially the analysing step and uploads.
- **Accessibility pass on Android:** TalkBack labels on chips and the jumper.
- **Old guest accounts** can pile up. `delete_stale_guests` exists; check that it's
  scheduled on the hosted project.
- **Test guest account:** one was created on the hosted project during the redesign
  walkthrough. Delete it in Supabase Auth.

## Google sign-in for test users (do this before production)
The app code is ready. Only setup is missing.

1. **Google Cloud Console:**
   - Create or select a project, then open APIs & Services, then the OAuth consent screen.
   - User type: **External**. App name "Nine Bands", plus support email and developer email.
   - Leave publishing status as **Testing**.
   - Under **Test users**, add each Gmail address that should be able to sign in. The limit
     is 100, and nobody else can sign in while the app is in Testing.
   - Scopes: the defaults only (email, profile, openid).
2. **Credentials:** Create credentials, then OAuth client ID, type **Web application**.
   - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`. The
     project ref is the subdomain of your Supabase URL.
   - Copy the client ID and client secret.
3. **Supabase dashboard:**
   - Authentication, Sign In / Providers, Google: turn it on and paste the client ID and
     secret. Save.
   - In the same Providers page, turn on **Allow manual linking**. Guests need it to save
     progress with Google.
   - Authentication, URL Configuration:
     - Site URL: `ieltsprep://`
     - Redirect URLs: `ieltsprep://**`, `exp://**` and `http://localhost:8081/**`.
4. **Test:**
   - On the installed APK: Welcome, then Continue with Google, using a test-user Gmail.
   - As a guest: Profile, then Save your progress, then Google. The band and plan should
     stay.
   - In the web preview (`npx expo start --web --port 8081` in `apps/mobile`): the same
     Google button.
5. **For production later:**
   - Click **Publish app** on the consent screen. Google may ask for verification if you
     add a logo or extra scopes.
   - Add the production privacy policy and terms URLs.
