# Google Play: Data safety answers

Draft answers for Play Console → App content → Data safety, written from what the code does
on 12 December 2026. Keep them in step with the Privacy Policy (`apps/mobile/src/lib/legal.ts`,
shown at `/privacy`). If you add analytics, a crash reporter, ads or a new AI provider, update
both. This is a starting point, not legal advice.

## Overview questions

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | Yes |
| Is all of the user data collected by your app encrypted in transit? | Yes (HTTPS to Supabase, AI providers and RevenueCat) |
| Do you provide a way for users to request that their data is deleted? | Yes: in the app (Profile → Delete account) and on the web page `/delete-data` |
| Account deletion URL (separate Play question) | `https://<your web domain>/delete-data` |
| Privacy policy URL | `https://<your web domain>/privacy` |

"Shared" means given to a third party for its own use. Supabase, Google (Gemini), OpenAI,
RevenueCat, the email provider and the Examiner Review markers all process data on your
behalf, so under Play's definitions that is collection, not sharing. Answer **Shared: No**
for every type below.

## Data types

| Category → type | Collected | Optional? | Purposes | What it is in the app |
|---|---|---|---|---|
| Personal info → Email address | Yes | Optional (guests use the app without one) | App functionality, Account management | Sign-in, codes by email, Google sign-in |
| Personal info → Name | Yes | Optional | App functionality, Account management | `full_name`, Google profile name |
| Personal info → User IDs | Yes | Required | App functionality, Account management, Fraud prevention | Supabase user id; also the RevenueCat app user id |
| Financial info → Purchase history | Yes | Optional | App functionality, Account management | Google Play purchase reference, redeemed access keys, Pro and review credits |
| Audio → Voice or sound recordings | Yes | Optional (Speaking only) | App functionality | Speaking answers; deleted after 30 days |
| App activity → Other user-generated content | Yes | Optional | App functionality | Essays, transcripts, practice answers, Examiner Review notes |
| App activity → App interactions | Yes | Required | App functionality, Analytics | Scores, streaks, lessons, mock progress; one paywall-view row per student, reason and day (`app_events`) |
| App activity → Other actions | No | | | |
| Location, Contacts, Photos, Calendar, Messages, Health, Web browsing | No | | | |
| Device or other IDs | No (check below) | | | |
| App info and performance → Crash logs | **Yes once `EXPO_PUBLIC_SENTRY_DSN` is set**, else No | Required | App functionality | Sentry crash reports (`lib/crash.ts`): the error, app version and device model, never student text. Off until the DSN is in the EAS environment |

Notes:
- **Ephemeral processing:** answer No. Essays and recordings are stored, not just processed.
- **Device IDs:** the app never calls RevenueCat's `collectDeviceIdentifiers`, and it has no ads
  SDK. Check RevenueCat's own Play Data safety guidance for its SDK version before submitting,
  in case it reports something by default.
- **Notifications:** study reminders are scheduled on the phone (`expo-notifications`
  local notifications). No push token is collected.
- **Google Sign-In:** covered by Email address and Name above.

## Before you submit

1. Host the web build so `/privacy`, `/terms` and `/delete-data` are public URLs, and put
   the real domain in the two URL answers above.
2. Check `SUPPORT_EMAIL` in `legal.ts` (`support@ninebands.app`) is an inbox you read.
3. **AI providers:** production uses Gemini's paid tier (confirmed 12 December 2026) and
   OpenAI's API, neither of which trains on API data, and the Privacy Policy says so. If you
   ever switch Gemini to the free tier, that sentence must change.
4. Have the Privacy Policy and these answers reviewed before launch.
