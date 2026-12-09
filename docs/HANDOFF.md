# Handoff: Nine Bands (IELTS Prep Engine)

Read this first, then `CLAUDE.md` (project rules) and `apps/mobile/AGENTS.md` (Expo rules).
State as of 2026-12-09, branch `ali/v2-app` (last pushed commit `ab28280`; `ab8f8af` is local).

## Start here: latest commit
All work is committed. The latest commit is `ab8f8af` on `ali/v2-app`. It is **not pushed
yet**; ask the owner before pushing. It covers:
- native Google sign-in (`auth.ts`, `app.json`, package files)
- intro slides with swipe and the rolling mascot (`welcome.tsx`, `Mascot.tsx`)
- the press-and-hold speaking answer (`MiniSpeaking.tsx`)
- voice-synced question text (`MascotChat.tsx`, `speech.ts`)
- Google turned on for the local stack (`supabase/config.jsonc`)

Typecheck, the 44 jest tests and lint all pass on this state.

## What the app is
An Android-first, IELTS-style practice app for South Asia. It covers all four skills, gives
diagnosis with every result (proof sentences, audio replays), grades Writing and Speaking
with AI, keeps a weakness tracker, and sets a daily 3-task plan. It's light mode only, with
pure white pages.

- **Mobile:** `apps/mobile`. Expo SDK 58, Expo Router, NativeWind, Zustand, TanStack Query,
  Reanimated 4.
- **Backend:** `supabase`. Postgres with RLS, Auth, Storage, and Deno Edge Functions. There is
  no other server.
  - Hosted project ref: `apyjlyidanmcmtmhpepp`.
  - The owner wiped all users on 2026-12-09, so the hosted project starts empty.
- **Grading:** Gemini, configured through env. `GRADER_PROVIDER=fake` is free and
  deterministic; use it for development and tests.
- **Design source:** the "IELTS Prep Engine — Design v2" canvas artifact, page "Redesign v3 ·
  clean" (24 light boards, r-01 to r-24).

## Built and working

### Auth
- Email and password sign-up with a 6-digit email code, plus forgot password.
- **Google sign-in, native on Android** (`src/lib/auth.ts`):
  - Uses `@react-native-google-signin/google-signin`. The account sheet shows "Nine Bands" and
    never leaves the app. The ID token goes to `supabase.auth.signInWithIdToken`.
  - Web and Expo Go fall back to the browser OAuth flow. There, Google shows the Supabase
    project address, because Expo Go can't load the native module. The library is loaded
    lazily with `require`, so Expo Go doesn't crash.
  - The library's config plugin is **deliberately not** in `app.json`. Without an
    `iosUrlScheme` it falls back to Firebase mode and breaks the Android build. Android needs
    no plugin.
  - The public **web** client ID is in `app.json` → `extra.googleWebClientId`. The secret is
    only in the Supabase dashboard and `supabase/.env`.
  - The owner confirmed Google sign-in works on a device.
- **Guest mode** ("Try it first, sign up later") signs the user in anonymously.
- **Save progress** attaches an email or Google to the same guest user, using
  `linkIdentity` with the native ID token. It needs **Allow manual linking** on in the
  Supabase dashboard.

### Onboarding
- **Intro slides** (`src/app/welcome.tsx`):
  - 3 slides. No circle behind the mascot, just the mascot and its ground shadow.
  - The mascot rolls in from the left, with rotation matched to the distance, and lands with a
    squash. On Next or a left swipe it rolls off to the right; on a right swipe it rolls back
    the other way. The shadow slides along without turning.
  - Text lines rise in one after another. The dots stretch into a pill.
  - Swiping uses `PanResponder` and only takes clearly sideways drags. Swiping left on the last
    slide works like Get started.
  - The slides are shown once per app run. If Welcome mounts again it opens on sign-in.
- **Goal step:** test type, exam date, target band and worries.
- **4-skill quick check:**
  - Listening, then Reading, vocabulary and grammar, all as staircase items.
  - A short writing paragraph, with no autocorrect and no paste.
  - 3 spoken answers in a chat with the mascot:
    - The words appear as the device voice says them. On Android, expo-speech `onBoundary`
      reports each word; elsewhere a timer starts when the voice starts.
    - The student **presses and holds** to answer, and a red fill grows with the time (up to
      45 s).
    - Letting go sends the answer and moves on. Anything under 5 s asks again.
- **Analysing**, then the result: a band range, a band per skill, and weak spots.
- **Plan step:** minutes per day, explanation language (en or ur_hi), and a reminder.

### Main tabs
These use a bottom nav on phones and a sidebar at 1024px and wider.

| Tab | What it shows |
|---|---|
| Home | Band card, weekly bar, streak and freezes, today's 3-task plan |
| Practice | Skill tiles, mock test, drills, band check, recent mistakes |
| Progress | Range chips, trend chart, skill bars, weak spots with a Drill button, history |
| Profile | Goal, weekly goal, AI credits, invite, explanation language, reminder, subscription, legal links, log out and delete |

### Practice engines and reports
- **Listening:** device text-to-speech that plays once.
- **Reading:** passage and questions toggle, plus question jumper chips.
- **Writing:** no autocorrect and no paste.
- **Speaking:** Parts 1 to 3 as a mascot chat, using the same voice-synced bubbles.
- Objective answers are marked on the server (`submit_objective_attempt`). The answer keys
  never reach the app.
- **Reports:**
  - Objective: proof highlights.
  - Writing: band ring, criteria, top fixes, and a Band 8 version.
  - Speaking: band ring and criteria.

### Other features
- Drills by weakness tag.
- Mock exam lobby.
- Streak freezes and weekly goal.
- Share result card.
- Referral codes: both people get +1 speaking credit.
- Paywall with a PKR/INR toggle, and access keys.
- The RevenueCat webhook function exists.

### Edge Functions
- `evaluate-writing`
- `evaluate-speaking`
- `evaluate-placement`: deployed.
- `revenuecat-webhook`
- `delete-account`
- `cleanup-audio`: deletes speaking audio after 30 days.

### Content
Original content only, in `supabase/content/*.mjs`, validated by
`node supabase/content/build-seed.mjs`.

| Skill | Practice | Diagnostic | Mock |
|---|---|---|---|
| Listening | 4 | 1 | 1 |
| Reading | 4 | 1 | 1 |
| Writing + Speaking | 10 | 2 | 2 |

The quick check has its own bank of 40 items.

## Builds (EAS, Android preview APK)
- Latest started build:
  `https://expo.dev/accounts/aliraza755/projects/ielts-prep-engine/builds/dce1b788-4b50-4cb5-bc61-b32e9a222ad1`.
  - It has native Google sign-in, the rolling slides and press-and-hold.
  - It does **not** have the voice-synced words or the swipe. **A new build is needed** to
    test those.
- `npx eas-cli` fails on this PC with npm "ECOMPROMISED Lock compromised". Use either of these
  instead:
  - Run `npm i -g eas-cli` once, then `eas build -p android --profile preview`.
  - Or install `eas-cli` into a scratch folder and run its `node_modules/.bin/eas`.
- Builds are signed by EAS. The SHA-1 of that keystore (expo.dev → project → Credentials) is on
  the Android OAuth client in Google Cloud. If the keystore ever changes, Google sign-in fails
  with DEVELOPER_ERROR, and the app says "isn't set up for this version".

## Testing Pro without paying
- Never add an app-side "Pro" switch. Pro is `users.plan_status`, written only by the server.
- To make an account Pro, the owner runs this in the Supabase SQL Editor:
  `insert into public.access_keys (code, product) values ('DEVTEST-PRO-01', 'pro_month');`
  Then redeem it in Profile. Use `speaking_pack_10` for credits. Each key works once.
- Before launch, delete unused test keys:
  `delete from public.access_keys where code like 'DEVTEST-%' and redeemed_by is null;`
- Once store billing exists, use Play Console **license testers** for free sandbox purchases.

## The owner runs these (production commands)
- `npx supabase db push`
- `npx supabase functions deploy <name>`
- `npx supabase secrets set ...`: never paste secret values into chat.
- SQL on the hosted database goes through the dashboard SQL Editor. Don't use the service-role
  key from the assistant's side; the owner declined that.

## Not yet verified on a device
- **Voice-synced words and slide swiping:** check them on the next APK.
- **Press-and-hold speaking:** the release-before-the-mic-is-ready path and the first-time
  microphone permission popup. The popup lifts the finger, so the app asks for a fresh press.
- **Writing and Speaking tests and reports** on a real account. Guests can't take graded
  tests, so these were never walked through on the new UI.
- **Guest → Save progress → Google** with manual linking on.

## Remaining to build
1. **Store billing:**
   - Play Console app, RevenueCat project and products.
   - Add `react-native-purchases`.
   - Set `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`. That turns on `storeBillingEnabled` in
     `src/lib/purchases.ts`.
   - Point the RevenueCat webhook at the deployed function.
2. **Web payments:** JazzCash, Easypaisa and UPI checkout pages that issue access keys.
   Redeeming keys already works.
3. **Azure pronunciation scoring** for Speaking. Today Gemini listens and grades.
4. **More content.** 4 practice sets per objective skill is thin. Aim for 15+ per skill, plus
   more Writing Task 1 charts and Speaking cue cards.
5. **Production release:**
   - Production EAS build (`app-bundle`).
   - Play Store listing, privacy policy URL, data safety form.
   - Add the **Play App Signing SHA-1** (Play Console → App integrity) to a Google Android
     OAuth client. Otherwise Google sign-in fails on Play-installed copies.
   - Publish the OAuth consent screen. Until then, only listed test users can sign in with
     Google.

## Worth improving
- **Speaking voice:** device text-to-speech quality varies by phone. Consider recorded or
  cloud TTS for examiner questions, and for Listening.
- **Hold-to-answer feel:** consider a short "release to send" haptic or animation, and a
  cancel gesture (slide away to discard).
- **Report gating:** decide what is Pro-only, and enforce it on the server, not just in the UI.
- **Empty states and errors** on slow networks: the analysing step and uploads.
- **Accessibility pass on Android:** TalkBack labels on chips, the jumper and the hold button.
  Also give the swipeable slides an accessible alternative; Next already covers this.
- **Stale guests:** `delete_stale_guests` exists. Check it is scheduled on the hosted project.
- **Speaking recordings** in Storage from the wiped users stay until the 30-day cleanup. Delete
  them earlier in Dashboard → Storage if needed.

## Checks before finishing
- In `apps/mobile`: `npm run typecheck && npm test && npx expo lint`
- From the repo root: `npx deno test supabase/functions/_shared` and
  `npx deno check supabase/functions/*/index.ts`
- React Compiler lint rules in this repo:
  - Use `.set()` on Reanimated shared values inside effects.
  - Don't read or write refs during render; use state instead.
