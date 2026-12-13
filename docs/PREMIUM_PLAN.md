# Nine Bands: the premium plan

Goal: a student **from any country** can prepare for IELTS **entirely inside this app**, and
feels the price is fair. That needs three things the app doesn't have yet:

1. It **teaches** (lessons and strategy), not only tests.
2. It looks and feels **premium**: calm, consistent, real audio, no placeholders.
3. Its band scores can be **trusted**.

Written 2026-12-09, from the full review of branch `ali/v2-app`. Each phase ends with
working, tested software. Don't start a phase before the one above it is done, except where
a step says it can run in parallel.

**Order of work: design first, then features.** The whole app is redesigned as a design
artifact (every screen, from this plan) before any feature code is written.

---

## Global audience and language (decided 2026-12-09)

- **The app is for IELTS candidates in every country.** It isn't a Pakistani or Indian app.
  Copy, examples, names, prices and imagery must work for a student anywhere.
- **English only for now.** Every explanation, lesson, report and AI feedback is in clear,
  simple English (aimed at a Band 5.5 reader).
  - **Done 2026-12-10:** `ur_hi` removed from the app, Profile and grader prompts
    (writing-v2, speaking-v2); the column is locked to `en`.
  - Remove the `ur_hi` explanation language from the app, the Profile setting and the
    grader prompts (bump the prompt versions). `CLAUDE.md` must be updated to match.
- **Built ready for more languages later.**
  - All UI strings go through one i18n layer (for example `i18next` with an `en` file), so
    adding a language later is a translation job, not a rewrite.
  - Lessons keep their text in a structure that can hold translations later.
  - The explanation-language idea comes back per country later, only if data shows demand.
- **Prices are shown in the store's local currency** (Google Play and RevenueCat handle
  this). No hard-coded currency.
- **Content is culture-neutral.** Use names, places and topics from many countries in
  passages, recordings and prompts, as the real exam does.

---

## Phase 0: Brand decisions (now)

The owner picks these on the canvas "Nine Bands brand options":
- **Mascot: chosen. Bun the bunny** (decided 2026-12-13, replacing Pip the ink drop, which
  had no personality). Picked from rounds of real-animal designs (macaw, fox, red panda,
  penguin, capybara, bees, hamster, seal, cat, panda). "Pip blue" stays the brand colour name.
- **Theme: chosen. Bento** (Round 3, option C; decided 2026-12-10). Grey canvas `#F2F3F5`,
  white tiles (radius 24, no borders), black pill for the one action per screen, Pip blue
  `#2F45E6` for "your focus", Outfit for all text. Navigation: 4 tabs (Today, Learn,
  Practice, Progress) in a floating bar; Profile behind the avatar. Lessons, tests and
  reviews use full-screen white "focus mode" with no tab bar. All 28 screens are on the
  canvas page "Round 4 · App design (Bento)".

Then:
- Record the choice in `CLAUDE.md` (the UI rules) and in this file.
- Run a trademark search on the name "Nine Bands" and on Pip, in the main markets (start with
  the UK, the EU, the US, India, Pakistan, Nigeria, the Philippines and the Gulf), before
  launch.
- Have a human illustrator refine the final mascot from our drawings. A human hand
  strengthens our ownership of the character, because in some countries purely
  AI-assisted art is weakly protected.

**Done when:** all three choices are written down.

---

## Phase 1: Design system and full redesign

Goal: every screen looks like it was made by one person, on purpose.

### 1.1 Tokens and type
- Replace the palette in `src/theme/tokens.ts`, `global.css` and `tailwind.config.js` with the
  chosen one. Keep `tokens.test.ts` (AA contrast) passing.
- Reduce to **ink + one brand colour + one highlight**, plus success and danger. No more
  five-colour icon chips.
- Load the chosen fonts with `@expo-google-fonts/*`. All are under the SIL Open Font
  License, so they're free for commercial use.
  - One display face, used for band numbers and big headings only.
  - One text face for everything else.
- Write a type scale (display, title, heading, body, caption) as Tailwind names, and use
  only those.
- Spacing scale is 4/8/12/16/24/32. One card radius, one field radius.

### 1.2 Components (`src/components/ui.tsx`)
- Rebuild these: `Button` (primary, secondary, ghost), `Card`, `ListRow`, `Chip`, `Tag`,
  `ProgressBar`, `BandRing`, `StatTile`, `SegmentedControl`, `Sheet`, `EmptyState`,
  `Skeleton`.
- Add new pieces for later phases: `LessonCard`, `HeroAction`, `ScoreDelta`, `AudioPlayer`
  (scrub, speed, replay a line), `Waveform`.
- One rule, applied everywhere: **flat cards with hairline borders, no thick or bottom-heavy
  borders.** Remove the v1 leftovers in `drills.tsx` and `ObjectiveReview.tsx`.

### 1.3 Mascot: Bun the bunny
- Drawn in `src/components/Mascot.tsx` (react-native-svg + Reanimated), same `mood`, `look`
  and `talking` API as before. Colours in `mascotColors` (`src/theme/tokens.ts`).
- **Why it looks cute** (research, 2026-12-13): "baby schema" proportions read as cute: a
  round, wide face, big eyes set low with a big forehead, a tiny nose and mouth (Glocker et
  al.; Lorenz). Faces matter more than bodies, so the head is about two thirds of Bun.
  Kawaii style (Molang, Pusheen, Sumikko Gurashi): simple round shapes, dot eyes with two
  highlights, no hard shading, one soft blush. Pastel bodies lose their edges at small
  sizes, so Bun has a soft periwinkle outline like a sticker, and the icon puts Bun on
  "Pip mist" (#E8EBFF), a soft tint of the brand blue (solid blue looked heavy behind the
  white bunny); the blue headband carries the brand colour.
- **Look:** milk-white fur, pink inner ears, heart nose, the bunny "w" mouth, a Pip-blue headband
  with "9 Bands" on it, which comes off when Bun wears headphones (gender neutral: no bow, lashes or other gendered cues; "they" in
  copy), the right ear folded at the tip, a fur tuft, cotton tail, round paws
  with pink pads. Paws are short mittens with no arms (long arms looked odd); raised paws sit on the
  edge of the head. On the welcome slides a side view of Bun (`MascotSide`) hops in, lands,
  turns to face you in the slide's pose, then turns and hops off on Next.
- **The ears are Bun's body language:** they perk up to listen or warn, wiggle when happy,
  and flop down when sad, sleepy or after a mistake. Each ear springs to its new pose.
- **Moods and where each is used:**

  | Mood | Where it appears | What Bun does |
  |---|---|---|
  | hello (wave) | onboarding, sign-in | waves a paw |
  | idle | Home, splash | breathes, blinks |
  | think | AI grading, analysing | looks up, one brow raised, thought dots |
  | listen | Listening, Speaking | blue headphones, ears up |
  | speak | Speaking chat | mouth moves, sound waves |
  | write | Writing editor | holds a pencil |
  | read | Reading, lessons | holds an open blue book |
  | correct | right answers (answer review, lesson Try items) | hop, happy eyes, a green tick |
  | oops | wrong answers in answer review and lesson Try items (friendly, never guilt) | squeezed eyes, ears flop, head shake |
  | celebrate (fire) | task done, band up | both paws up, confetti, jump |
  | sleepy | reminders | eyes closed, ears down, z z |
  | graduate | lesson done, target reached | graduation cap |
  | worried | streak at risk on Today, delete account | worried brows, sweat drop, trembles |
  | sad | streak lost | droopy eyes, a tear, ears flat |
  | warn | warnings: the last minute of a timed test, 0–1 AI checks left, out of checks | wide eyes, ears straight up, "!" |
  | curious | typing in forms | leans to follow the text |
  | shy / peek | password fields | eyes shut with a big blush / a wink |

- **App icon and splash:** made from `assets/bun.svg` by `scripts/mascot-art.mjs` (headless
  Edge): `icon.png` (face fills the square on Pip blue), the adaptive icon layers
  (foreground inside the safe zone, blue background, a monochrome silhouette for themed
  icons), `splash-icon.png` and `favicon.png`.
- Bun never sits beside data (band cards, reports), where it competes with the numbers.
- Respect Reduce Motion: show still poses instead.
- Later: move the animation to a Rive state machine once the art is final.

### 1.4 Motion and feel
- `expo-haptics` on correct answers, task done, band up, and press-and-hold start/send.
- One spring for presses and one for sheets, shared everywhere through a `motion.ts`.
- Skeleton loaders instead of "Loading…" text.
- Respect Reduce Motion (Reanimated `useReducedMotion`).

### 1.5 Redesign every screen
Work in this order, with the new components only:
1. Home
2. Practice
3. Progress
4. Profile
5. Set list
6. Tests: Listening, Reading, Writing, Speaking
7. Reports
8. Paywall
9. Onboarding and quick check
10. Auth
11. Legal

**Done when:**
- No screen uses a raw colour or a size outside the scale.
- Every screen has one primary action.
- Typecheck, tests and lint pass.
- It has been checked on a device APK.

---

## Phase 2: Trust and money (can run in parallel with late Phase 1)

### 2.1 An honest paywall
**Status 2026-12-10: built.** Benefits match the code, the first line follows `from`, and a
labelled sample Writing report sits on the paywall (a rendered sample, not a screenshot).
- List only benefits that exist.
- Fix the Pro contradiction: the paywall says "20 speaking checks", but the Practice tile
  says "Unlimited".
- Contextual first line: the benefit matches the screen the user came from (a Writing
  report leads with essay checks).
- Show a real sample report (a screenshot of an actual Writing report) on the paywall.

### 2.2 Honest band maths
**Status 2026-12-10: built** in `src/lib/bands.ts` (Today, Practice, Progress, set list).
- Show the overall estimate only after a full test in all 4 skills; until then, show
  per-skill bands.
- Draw trend lines per skill. Drills and the quick check never enter the trend.
- Show a range (for example "6.0–6.5") whenever the estimate comes from little data.

### 2.3 Payments
**Status 2026-12-10: app side built** (`react-native-purchases`, prices and trial from Play,
restore). Still needed from you: Play Console app + subscriptions with a 3-day trial,
RevenueCat project + webhook secret, the public SDK key, and an EAS build to test.
- **First:** Google Play billing through RevenueCat (`react-native-purchases`), plus the
  webhook. Play shows local prices in every country. A 3-day trial.
- **Then:** App Store billing for the iOS release.
- **Later, per country, only where data shows demand:** a web checkout with local payment
  methods that issues access keys (the redeem flow already exists). No country-specific
  payment UI in the app itself.

### 2.4 Grader calibration
**Status 2026-12-10: harness built** (`supabase/tests/calibration`). Needs the
examiner-marked samples before a real run.
- Collect 50 Writing and 30 Speaking samples marked by a former examiner (also used as the
  seed of the Examiner Review product in 5.8).
- Add `supabase/tests/calibration/` with those samples and a script that runs the grader
  and reports the mean absolute error per criterion.
- Target: within ±0.5 band in 80%+ of cases. Tune the prompts until met, and bump
  `prompt_version`.
- Publish the result on the paywall and in the store listing.

**Done when:** a real payment turns an account Pro, and the calibration report meets the
target.

---

## Phase 3: The syllabus and the Learn layer
**Status 2026-12-11: first release built.** Lessons migration with server-side marking and
locks (`20261211000001_lessons.sql`), 27 lessons (one per weakness tag, one free per area)
in `supabase/content/lessons.mjs`, the Learn tab, area, lesson and Try screens (canvas
S09–S12), and every "Fix X" opens the lesson first. Still to write: the rest of the ~110
syllabus lessons (format, timing, Task 1 visual types, Task 2 question types, topic banks).

Goal: the app teaches every part of the exam. Every weakness tag links to a lesson.

### 3.1 Lesson format (every lesson is the same shape, 3–6 minutes)
1. **What it is:** the question type or task, with a real-looking example.
2. **The method:** 3–5 numbered steps the student can repeat in the exam.
3. **Worked example:** the method applied, step by step, with the answer proved.
4. **The trap:** the most common mistake and how to spot it.
5. **Try 3:** three quick questions, marked on the server, that feed the weakness tracker.
6. **Next:** a drill for the same tag.

Explanations are in simple English for everyone (see "Global audience and language").

### 3.2 Data model (new migration)
- `lessons`: id, slug, module, skill_tag, title, minutes, order_index, is_free, body_json
  (the blocks above), try_items (references to `tests_bank` items), version.
- `lesson_progress`: user_id, lesson_id, completed_at, try_score. Written by an RPC, not the
  app.
- Content lives in `supabase/content/lessons/*.mjs` and is validated by `build-seed.mjs`
  (every Try item exists, every tag is known).

### 3.3 The syllabus

**Listening** (one lesson per part plus one per question type):

| Area | Lessons |
|---|---|
| Format | The 4 parts, how the audio works, transferring answers |
| Question types | Form/note/table completion, Flow-chart completion, Multiple choice (one and several answers), Matching, Plan/map/diagram labelling, Sentence completion, Short answer |
| Skills | Predicting the answer, Distractors and corrections ("no, sorry, it's…"), Numbers, dates and spelling, Signpost words, Following accents |

**Reading:**

| Area | Lessons |
|---|---|
| Format | Academic vs General Training, timing (20 min per passage) |
| Question types | Multiple choice, True/False/Not Given, Yes/No/Not Given, Matching information, Matching headings, Matching features, Matching sentence endings, Sentence completion, Summary/note/table/flow-chart completion, Diagram label completion, Short answer |
| Skills | Skimming, Scanning, Paraphrase spotting, Not Given vs False, Time management |

**Writing Task 1 Academic:**

| Area | Lessons |
|---|---|
| Visual types | Line graph, Bar chart, Pie chart, Table, Mixed charts, Process diagram, Map (change over time) |
| Skills | Writing the overview, Grouping data, Language of change and comparison, Approximation, 20-minute plan |

**Writing Task 1 General Training:** formal, semi-formal and informal letters, purpose and
tone, the 3 bullet points.

**Writing Task 2:**

| Area | Lessons |
|---|---|
| Question types | Opinion (agree/disagree), Discuss both views, Advantages/disadvantages, Problem/solution, Two-part question |
| Skills | Unpacking the question, Thesis and position, Paragraph = one idea + support, Examples that work, Linking without overusing linkers, Conclusion, 40-minute plan |
| Criteria | What each band needs in Task Response, Coherence, Lexical Resource and Grammar |

**Speaking:**

| Area | Lessons |
|---|---|
| Parts | Part 1 (short answers that extend), Part 2 (1-minute notes, 2-minute talk structure), Part 3 (opinion + reason + example, speculating, comparing) |
| Skills | Fluency without fillers, Paraphrasing when stuck, Intonation and word stress, Common sound errors by first-language group (for example v/w, th, final consonants, vowel length, r/l), chosen by the student's own mistakes |

**Vocabulary and grammar (all skills):**
- 20 topic word banks: education, environment, technology, health, work, cities, family,
  crime, media, travel, culture, food, sport, science, government, economy, ageing,
  globalisation, housing, transport.
- Collocations.
- Academic word list essentials.
- Grammar for the band: articles, prepositions, tenses, subject–verb agreement, complex
  sentences, conditionals, passive, relative clauses.

Rough total: about 110 lessons. The first release needs the 40 that match the weakness tags
that exist today.

### 3.4 In the app
- A **Learn** entry in Practice, grouped by skill, with a progress ring per area.
- Every "Fix X" button opens the lesson for X first (if not done), then the drill.
- Lesson screen: a scrolling article with sticky "Try 3" at the end. Lessons work offline
  after the first open.

**Done when:**
- Every weakness tag in `src/lib/tags.ts` has a lesson.
- The first 40 lessons are live.
- "Fix X" goes through the lesson.

---

## Phase 4: Content at premium scale

### 4.1 Real audio for Listening
*(pipeline built 2026-12-11: `supabase/content/build-audio.mjs`, Azure neural voices in 8
accents, per-line MP3s in the private `listening-audio` bucket readable only when you can
open the test, `20261214000001_listening_audio.sql`, recorded playback and replay in the app.
Rendered and live (2026-12-12): all 8 Listening tests. Speaking examiner voice added: one
examiner per set reads Parts 1 and 3 and the Part 2 lines, device voice as fallback
(the onboarding Quick Check was removed on 2026-12-12: onboarding is now goal + daily plan,
and Home's free band check, with recorded voices, is the one level test). Room tone still to do (needs ffmpeg).
Speaking drills added: 5, one per Speaking weak spot, linked from their lessons.)*
- Pipeline: a script in `supabase/content/` renders each transcript line with neural TTS in
  several voices and accents (British, Australian, North American, New Zealand, Irish,
  plus some speakers from other countries, as the real test uses), adds light room tone, and uploads the MP3s to Storage.
- Generate once and keep them as files. Never synthesise at runtime.
- The player plays the file once in test mode, and allows scrubbing and replay in review.
- Use device TTS only as an offline fallback.
- Use the same pipeline for the Speaking examiner's voice.

### 4.2 Volume targets (all original writing, validated by `build-seed.mjs`)

| Item | Now | Target |
|---|---|---|
| Listening practice sets (all 4 parts) | 4 | 16 |
| Reading practice passages (Academic) | 4 | 16 |
| Reading General Training sections | 0 | 8 |
| Writing Task 1 Academic visuals | 2 | 24 (all 7 visual types) |
| Writing Task 1 GT letters | 0 | 10 |
| Writing Task 2 prompts | some | 40 (all 5 types) |
| Speaking Part 1 topics | some | 30 |
| Speaking Part 2 cue cards + Part 3 | some | 50 |
| Full mock tests | 1 | 6 |
| Drills | few | 3 per weakness tag |

- All 11 Reading question types and all 7 Listening types exist in the engine.
- New renderers: map and plan labelling, matching (drag or select), summary with a word box,
  flow-chart, diagram labels.
  *(built 2026-12-12 as layout groups: `groups` in content, `extra_json.groups`, drawn by
  `features/exam/QuestionList.tsx` and `components/PlanDrawing.tsx`; marking unchanged. Samples:
  reading-fog-collectors (matching, flow-chart, word box, diagram) and listening-wetland-park (map).
  2026-12-12: their own weakness tags (reading_matching_features, reading_summary_completion,
  reading_diagram_flowchart, listening_map_plan) with a lesson each and 3 Reading drills
  (`20261216000007`, `20261216000008`). Table completion added the same day (layout "table", drill `20261216000009`). Still to add: a map drill with audio.)*
- Every objective item has a proof sentence and a trap explanation.
- Every Writing and Speaking prompt has a model answer with notes (free to read). That is
  where students learn what Band 7+ looks like.
  *(built 2026-12-12: `supabase/content/models.mjs` (8 Writing, 6 Speaking, 72 notes that
  quote the answer), checked by `build-models.mjs` (word minimum, Part 2 fits its time, one
  answer per question). Stored in `model_answers` (`20261216000010`, service role only) and
  read through `get_model_answer`, so it never travels with the prompt. `(app)/model/[id].tsx`,
  opened from the reports and a button on every Writing/Speaking set, locked ones too.)*

**Done when:** the targets are met and the validator passes.

---

## Phase 5: Premium features

1. **Writing rewrite loop:** *(built 2026-12-12: Pro only, so no credit is spent (Pro writing
   is unlimited; "half a credit" never applied). `20261216000002_writing_rewrite.sql` adds the
   'rewrite' context and `rewrite_of`; rewrites never count towards bands, the plan or the
   weakness tracker; up to 5 per essay; the report shows each criterion's change and a
   word diff.)*
   - Edit the graded essay and resubmit at half a credit.
   - Show a diff with the band change per criterion ("Grammar 5.5 → 6.5").
2. **Speaking replay:** *(built 2026-12-12: each part in the report has the student's own
   recording with play/pause and a seek bar; the sentence being said is highlighted and
   tapping one plays from about there (estimated from its place in the transcript, since
   there are no word timings); fixed phrases are underlined. A note says when the audio
   will be deleted; after that only the transcript shows. No schema change.)*
   - Play your own recording in the report, line by line, with the transcript and fixes.
   - The audio is still deleted after 30 days.
3. **Dynamic Part 3:** *(built 2026-12-12: after Part 2 the app uploads the answer and calls
   speaking-followups, which hears it and writes 4 Part 3 questions (followups-v1 prompt),
   saved in speaking_followups (service role only) so grading uses the questions really
   asked. New questions are spoken in the set's Azure examiner voice (voice names now in
   audio_json); the fake grader skips speech. No credit, but one is needed; 12 a day. Any
   failure or a 25 s wait falls back to the standard questions.)*
   - The examiner's follow-ups come from your Part 2 transcript (a short Gemini call with a
     versioned prompt).
   - The examiner speaks with recorded or neural voices.
4. **Azure pronunciation scoring:**
   - Real phoneme-level scores.
   - Practice words built from the student's own mispronounced words.
   - Replaces the LLM's "Clarity %".
   *(deferred 2026-12-12: Azure's pronunciation REST API takes at most 30 seconds of 16 kHz
   WAV or OGG Opus per request, the app records M4A answers of up to 2 minutes, and Edge
   Functions can't convert audio. Revisit with Opus recording on Android plus server-side
   splitting, or an on-device SDK. Until then the AI listening step gives clarity and the
   student's unclear words.)*
5. **Vocabulary SRS:** *(first release built 2026-12-12: `20261212000001_vocab_srs.sql`, 60
   topic words in `supabase/content/vocab.mjs`, cards from Writing fixes, 20-card free cap,
   the guided session screens S06–S08 and "swap a step". 2026-12-12: all 20 topic banks
   (120 words, `20261216000005_vocab_topic_banks.sql`) and short Speaking upgrades as cards
   (`20261216000006_vocab_speaking_fixes.sql`).)*
   - Cards from the topic banks, plus every word and phrase fixed in the student's own
     Writing and Speaking reports.
   - Daily review with SM-2-style spacing, as one of the daily tasks.
6. **Exam-date study plan:** *(screen built 2026-12-10: `(app)/plan.tsx` + `lib/studyPlan.ts`,
   opened from Today's exam line and Progress. Weeks from the start date to the exam:
   baseline, skills furthest from the target first, then mocks; progress from real lessons,
   attempts and mocks; the tile shows today's estimate, never a projection. Free sees the
   outline, later weeks' lessons and mocks stay Pro on the server. The weeks are laid out
   on the server (`20261213000001_study_plan.sql`): started weeks are frozen, later weeks
   adapt to today's bands, and the daily drill and practice task follow the week's skills.)*
   - A week-by-week path counted back from the exam date (lessons → practice → mocks), and
     the daily 3 tasks come from it.
   - "On track for 6.5 by 14 Feb" with an honest range.
7. **Full mock exam:** *(summary report built 2026-12-12: `(app)/mock/[id].tsx` +
   `lib/mockReport.ts`. Each skill's band against the target, opening its review; the biggest
   gap is the next focus, with the weakest Writing/Speaking criterion; the overall band with
   no Pip beside it. The lobby and session are on i18n. Writing in a mock is now Task 1 (a
   chart for Academic, a letter for General Training) and Task 2, with Task 2 counting twice
   (`20261216000012`: update_mock(); older mocks keep Task 2 alone). Reading is three
   passages (10 + 15 + 15 questions, 20 min each) marked together out of 40 with raw_to_band
   (`20261216000015` content, `…16` format 3). Listening is four parts (a
   conversation, a talk, a discussion and a lecture; 40 questions) marked together the same
   way (`20261216000017` content, `…18` format 4). The full mock is now the real test's shape:
   about 2 hours 30 minutes. Parts 2–4 use the device voice until rendered with build-audio.)*
   - Real timing (about 2h45), with the computer-delivered IELTS-style layout (split
     passage and questions, highlighter, notes, word count, timer).
   - Ends with a full report across all 4 skills.
8. **Examiner Review add-on:**
   - A human former examiner marks one essay or one speaking test within 48 hours, sold
     separately.
   - The marked samples feed grader calibration (Phase 2.4).
   *(built 2026-12-12: `20261216000020_examiner_review.sql`. A review credit (product
   `examiner_review`: an access key now, a store product id containing "examiner_review"
   later) sends one report to the queue; it can be cancelled for the credit back until a
   marker opens it. Markers are rows in `public.examiners` (add them in the SQL editor);
   they use `/examiner` (a row on Profile), claim a review for 12 hours, see the task and
   the answer (and hear the recordings) but never the student or the AI marks, choose half
   bands, write a summary and add notes that must quote the answer. The server works out
   the overall band and keeps the AI marks beside it for calibration. Nobody marks their
   own answer. Still to do: hire markers, set the price, and a refund rule for late reviews.)*
9. **Offline:** lessons, listening audio and reading sets cached for offline practice.
   *(Reading and Listening built 2026-12-12: `lib/offline.ts` + `(app)/offline.tsx`. A save
   button on each set keeps the test (never the answers) and, on phones, its Listening
   MP3s; with no connection the test opens from the saved copy, and practice answers wait
   in an outbox that is marked on the server when the app is back online. Up to 12 sets;
   mocks and band checks are never queued. Lessons added the same day: "Save all my lessons"
   keeps every lesson the student can open (text only); offline Try answers and the finish
   wait on the device and go to check_lesson_item / complete_lesson when back online (the
   server keeps the first answer, so resending is safe).)*
10. **Test-day guide:** booking, what to bring, timing, computer-delivered vs paper, and the
    rules for the day. *(built 2026-12-12: `(app)/guide.tsx`, opened from Profile and the
    study plan; a Computer/Paper switch, a countdown to the exam date, general advice with
    "usually" where centres differ, and "your test centre's email always wins".)*

### Free vs Pro
- **Free:**
  - every lesson's first half, plus 1 full lesson per area
  - the band check and quick check
  - 2 practice sets per skill
  - drills
  - 2 Writing and 2 Speaking checks
  - SRS with 20 cards
- **Pro:**
  - all lessons
  - all sets and mocks
  - unlimited Writing checks and the rewrite loop
  - 30 Speaking checks a month, with replay, Part 3 and pronunciation
  - unlimited SRS
  - the study plan
- **Add-ons:** speaking packs, Examiner Review.
- Enforce the limits on the server, never only in the UI.

---

## Phase 6: Launch

- Production EAS build (`app-bundle`), and add the Play App Signing SHA-1 to the Google
  OAuth client.
- Publish the OAuth consent screen.
- *(2026-12-12: Privacy Policy brought up to date in `lib/legal.ts` (OpenAI, Examiner Review
  markers, paywall-view records, offline copies); draft Data safety answers in
  `docs/PLAY_DATA_SAFETY.md`.)*
- Play listing: screenshots of the new design, a privacy policy URL, the data safety form,
  the calibration claim, and "IELTS-style practice, not affiliated with IELTS, the British
  Council or IDP".
- Accessibility pass with TalkBack (chips, jumper, hold button, lessons). *(code pass 2026-12-12: every Pressable
  has a role or label; the band-check hold button becomes tap-to-start/tap-to-send while a
  screen reader is on (`lib/a11y.ts`); jumper and chips reach 48 dp touch targets and the
  jumper says "answered"/"not answered" and which is current; lesson answers report
  "checked". Still to do: listen through it with TalkBack on a device build.)*
- Analytics on the funnel: onboarding → band check → first lesson → first paid action. Use
  no essay or transcript text. *(built 2026-12-12: `20261216000021_funnel.sql`. Every step comes from
  existing tables except paywall views (`app_events`, one row per student, reason and day).
  In the SQL editor: `select * from public.funnel('2026-12-01', current_date);` and
  `select * from public.paywall_reasons(...)`. Service role only.)*
- Delete the `DEVTEST-%` keys, and check that `delete_stale_guests` and `cleanup-audio` are
  scheduled. *(checked 2026-12-12: both cron jobs are active on hosted; one redeemed
  DEVTEST key is left.)*

---

## Order of work

0 → 1 → (2 alongside late 1) → 3 → 4 (audio pipeline can start during 3) → 5 → 6.
