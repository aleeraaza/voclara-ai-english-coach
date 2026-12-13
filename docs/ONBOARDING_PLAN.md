# Onboarding rebuild and pre-launch fixes (plan, 2026-12-13)

Written after a review of the code on `ali/v2-app` (`3e575d9`). Read with `HANDOFF.md` and
`PREMIUM_PLAN.md`.

**Status, 2026-12-13: the onboarding rebuild is built (commit `0a43c82`; migration on hosted).**
- Migration `20261216000022_onboarding_goals.sql` is applied locally and on hosted (2026-12-13). It adds
  `purpose`, `prev_scores`, `skill_minimum` and `skill_confidence`, and changes
  `skill_gap_order` and `build_roadmap_task`.
- `app/onboarding.tsx` has the 5 steps (4 for retakers). The shared logic is in
  `lib/goals.ts` (with tests) and the form pieces are in `components/goalParts.tsx`.
- Home has a day-1 plan, the band-check row, last scores and the per-skill minimum flag, and
  a 60+ extra row.
- The save-progress ask now comes after the band-check result or the first finished
  session (`lib/savePrompt.ts`).
- Mic priming is on the Speaking intro. Edit goal is on i18n and has the reason and the
  minimum.
- There are 3 new integration tests.
- Not done:
  - The in-app review prompt (needs `expo-store-review` and a native build).
  - The `reminder_time` column. It was dropped: the reminder stays on the device.
  - Deleting `placement.mjs`, `build-placement.mjs` and `evaluate-placement` (ask first).

## What's wrong with onboarding today

The flow is: 3 welcome slides → sign in or guest → onboarding (goal, then daily plan) →
Home → an immediate "Save your progress" screen for guests → the 15-minute band check.

1. **Half the answers do nothing.**
   - "What worries you most?" is written to `users.focus_skills`. Nothing reads it: not the
     roadmap, not Home, not the band check.
   - "Time each day" is saved to `daily_minutes`, and the cards promise different plans
     ("20 minutes: a drill and one practice task"). The roadmap gives everyone the same 3
     tasks. Only `plan.tsx` shows the number. That promise isn't true today.
   - The reminder is fixed at 8 PM. The Android 13+ permission prompt appears with no
     explanation when "Start my plan" is tapped.
2. **No reason, no requirement.** It never asks why they're taking IELTS. The answer
   (university, migration, work or registration) decides Academic vs General Training, the
   real target and how urgent it is. Many requirements are per skill ("6.5 overall, no band
   below 6.0"; Canada's CLB 7 is 6.0 in each General Training skill). A single overall
   target chip can't express that, and the weakest skill is usually what blocks them.
3. **Retakers are treated like beginners.** A large share of IELTS students have taken the
   test already and know their four bands. The app doesn't ask. A retaker who got 7/7/6.5/5.5
   and needs 6.0 everywhere has an obvious plan (Speaking). We make them sit a 15-minute
   check to find that out.
4. **Academic vs General is a guess.** There's no "Not sure" option and no explanation.
   Migration students often don't know they need General Training.
5. **Day 1 is empty.** Home shows no daily plan until the whole band check is done
   (`hasPlan` in `home.tsx`). The `placement_band` branch is now dead code because the quick
   check was deleted. So the first real task is 15 minutes long. Many people will open the
   app, see a long test and leave.
6. **The sign-up ask comes too early.** A guest gets "Save your progress" straight after
   onboarding, before any progress exists. The welcome screen promises value before forms,
   and this undoes it.
7. **No payoff.** The flow ends on a time picker. There's no "here's your plan" moment
   (days left, the gap to the target, what happens this week), which is the screen that
   makes a student feel the app understood them.
8. **No microphone priming.** Speaking is the feature people pay for. The first time the mic
   permission comes up is in the middle of the band check, with no context.

## What good onboarding includes (research summary)

- **Value before the account.** Duolingo tested delaying sign-up until after a lesson and
  kept it. We already do this with guests; just don't ask again until there's something to
  save.
- **A short quiz whose answers visibly change the product.** The IDP app asks for the target
  score and the skills to prepare for, then shapes the materials. Every question we ask must
  change something the student can see.
- **Placement as an option, not a gate.** Duolingo sends experienced users to a placement
  test and lets everyone else start right away. For us: retakers enter their scores, and
  everyone else gets a short first task before the full band check.
- **A soft paywall after the quiz and the first result, never before.** Speak and similar
  apps offer the trial once the plan is shown. For us that's after the band-check reveal.
- **Ask for a permission right before the moment it's useful, with one line on why.** Since
  Android 13, notifications are opt-in. A pre-prompt raises the number of people who say yes.

### Don't include
- Country, first language, age or gender. CLAUDE.md forbids country UI and assuming the
  student's first language, and these change nothing in the product.
- "How did you hear about us?" Play Console install data covers this for free.
- A level test inside onboarding. That's the band check's job, and it has recorded voices.
- Score promises ("Band 7 in 30 days"). They're dishonest and they're a store-policy risk.
  Show the gap and the weekly plan, not a prediction.
- A paywall before the student has seen a result.
- More welcome slides. Three is already the most people tolerate. Make them skippable.

## The new flow (5 short screens, about 90 seconds)

1. **Why IELTS?** University or college · Work or professional registration · Migration or a
   visa · Just improving my English. It pre-selects the test type on the next screen.
2. **Your test.**
   - Academic / General Training / Not sure. "Not sure" gives one line of help and defaults
     from the reason.
   - Date: booked (date picker) / not booked yet (1–4 month chips) / just exploring.
   - "Taken IELTS before?" If yes, four optional score steppers. These are saved as
     self-reported: they never enter `bands.ts` maths and are shown as "your last test".
3. **Your target.**
   - The overall band.
   - "Do you need a minimum in each skill?" If yes, one per-skill minimum, with the common
     patterns as hints and a "check your own requirement" note.
4. **How each skill feels.** Four rows rated Weak / OK / Strong. This replaces "worries" and
   is actually used (see below). Retakers skip it because their scores already answer it.
5. **Your plan.**
   - A summary tile: days left, target vs last score, the weakest skill, today's first task.
   - Time each day, and a reminder **time** picker. A soft-ask comes before the system prompt.
   - The black pill: "Start: 3-minute warm-up" (a drill in the weakest skill), with the band
     check as the next step on Home.

After that:
- **Mic priming** comes before the first Speaking task (one screen with Pip in `listen`
  mood).
- **The save-progress ask** moves to the band-check reveal ("Save your band so you don't lose
  it").
- **The paywall or trial offer** comes after the band-check reveal, once RevenueCat is live.
- **An in-app review prompt** (`expo-store-review`) comes after the first Writing or Speaking
  report at or above the student's last band.

## Make every answer count
- **Roadmap:** `focus_skills` or the self-ratings weight task choice until the band check
  replaces them with measured weaknesses.
- **Daily minutes:** 20 min = 2 tasks, 45 = 3, 60 = 3 plus an optional extra. This is a
  server-side roadmap change, and the onboarding copy must match it.
- **Per-skill minimum:** Home and Progress flag any skill below its minimum ("Speaking
  5.5 · needs 6.0"). That skill gets priority in the roadmap.
- **Reason:** changes copy only (paywall first line, Home greeting tip), never marking.
- **Day 1:** Home shows a plan before the band check, built from the self-ratings or last
  scores. Delete the dead `placement_band` branch.

## Schema (one new migration)
On `public.users`, columns the app may update (add them to the column grant):
- `purpose`: text, one of study, work, migration or general.
- `prev_scores`: jsonb, `{listening, reading, writing, speaking}`, half bands, nullable.
- `skill_minimum`: numeric(2,1), nullable.
- `skill_confidence`: jsonb.
- `reminder_time`: text. The reminder stays a local notification; this column is kept only
  so the choice survives a reinstall.

Change the roadmap function to read `daily_minutes`, `focus_skills` / `skill_confidence` and
`skill_minimum`. Remove the `placement.mjs` and `build-placement.mjs` leftovers and the
`evaluate-placement` function (ask first).

## The rest of the app, ranked by launch risk

1. **It can't take money.** There's no RevenueCat key or Play products. Everything else is
   free until this is done.
2. **It can't be listed.** There's no production build, the OAuth consent screen isn't
   published, and the privacy URL isn't hosted.
3. **General Training Reading doesn't exist.** All 19 reading sets are Academic. Migration
   students, probably the biggest paying group, pick General Training and get the wrong
   test. Write GT Section 1–3 sets (short notices, workplace texts, one long passage)
   before launch, or label GT Reading "coming soon" honestly.
4. **Content is thin for a subscription.** There are about 5 Listening, 5 Reading and 10
   Writing/Speaking practice sets, plus 1 full mock. A Pro user can finish it in a week, so
   aim for about 3× before charging monthly. This is the main reason someone would cancel.
5. **There's no crash reporting.** Add Sentry (free tier). One crash on a cheap phone in
   Lahore and we'd never know about it.
6. **There's no way to ship a fix fast.** Add EAS Update (`expo-updates`, free tier) so JS
   fixes don't wait for Play review.
7. **It's only tested on a Pixel 4 emulator.** Test once on a low-RAM Android phone with slow
   data. The audio, uploads and offline queue are where this will break.
8. TalkBack run, the DEVTEST key and the unused function: already on the HANDOFF list.

## Order of work
1. Phone-test bugs from the current build (already the next request).
2. Onboarding rebuild: migration, 5 screens, i18n keys, roadmap changes, day-1 plan, moved
   save/review prompts, mic and notification soft-asks. Tests: `sessionPlan`/`studyPlan`
   unit tests, plus the roadmap in the integration test (fake grader).
3. Sentry + EAS Update (small, and needed before the production build).
4. General Training Reading content (or the honest "coming soon").
5. RevenueCat + Play billing, then the paywall after the band-check reveal.
6. Production build → OAuth → listing → TalkBack.
7. More content, ongoing.
