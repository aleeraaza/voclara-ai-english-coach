# Stitch layout briefs

Light screens use `body` classes `bg-light-background text-light-on-background font-body antialiased`. The primary action is a full-width pill: `bg-light-primary text-light-on-primary border-b-4 border-feather-green-dark` (green, not gold). Gold is `light-secondary-container` / `gold-soft` / `gold-accent`. Cards are white `bg-light-surface` with `border-2 border-light-outline-variant` unless noted. Live screens set `html class="dark"` and `body` `bg-dark-background text-dark-on-background font-body antialiased`.

## onboarding-2-band — Onboarding 2 — Know Your Band

Phone column, `max-w-md`, page padding, space-between. Full-bleed `bg_playful_waves.jpg` at opacity-55 (empty alt).
Header: `icon_auth_orb.jpg` alt “Voclara logo”, 36px, `border border-light-outline-variant`, word “Voclara”. Tertiary text button “Skip” in `text-light-primary`, no fill.
Square illustration, max height 256, white, `border-2 border-light-outline-variant`: `illus_band_medallion.jpg` alt “Golden band medallion with rising green progress bars”.
Elevated card, same 2px outline: gold circle `bg-light-secondary-container` with filled `award_star`. “ESTIMATED BAND” / “IELTS-style practice”. Band “6.5” is `text-light-primary` headline.
Bars: “Fluency” 7.0 (`text-light-primary`, bar `bg-light-primary` width 4/5) and “Grammar” 6.0 (`text-light-secondary`, bar `bg-light-secondary-container` width 2/3). Track is `bg-light-surface-container-high`.
Centered display: “Ace IELTS & speaking exams.” Body: “IELTS-style mocks give you an estimated band and the 3 fixes that matter most.”
Progress: “Onboarding step 2 of 4”. Active dash `bg-light-primary`; the other three dots `bg-light-outline-variant`.
Footer CTA is the green primary pill, not gold: “Next” plus `arrow_forward`.

## onboarding-3-urdu — Onboarding 3 — Explained in Urdu

Same shell as band onboarding: waves at opacity-55, logo `icon_auth_orb.jpg`, “Voclara”, tertiary “Skip”.
Illustration `illus_urdu_bridge.jpg` alt “Two overlapping speech cards connected by a glowing translation arc”, same square white frame with 2px outline.
Correction card, 2px outline: error `close` plus strikethrough “I go yesterday” (`text-light-error`); filled `check_circle` plus “I went yesterday” in `text-light-primary`.
Urdu box is `dir="rtl" lang="ur"`, `bg-light-surface-container-low`, 1px `border-light-outline-variant` (not gold): “کل” ماضی ہے، اس لیے go کی جگہ went بولیں۔
Centered display “Explained in Urdu.” Body: “Every correction comes with a simple explanation in your own language.” Both lines are center-aligned under the card.
Dots: step 3 of 4, third dash `bg-light-primary`, others `bg-light-outline-variant`.
Green primary pill “Next” plus `arrow_forward`. No gold button.
Images: `bg_playful_waves.jpg`, `icon_auth_orb.jpg`, `illus_urdu_bridge.jpg`.

## onboarding-4-interviews — Onboarding 4 — Field Interviews

Same header: waves opacity-55, `icon_auth_orb.jpg`, “Voclara”, tertiary “Skip”.
Illustration `illus_interview_prep.jpg` alt “Career briefcase, golden studio microphone, and rising star badge”.
Card, 2px outline: lavender circle `bg-lavender-soft text-lavender-accent` with `work`, title “Field Interview”, pill “8–10 Qs” on `bg-primary-soft text-light-primary`.
Chips, 1px outline on `bg-light-surface-container-low`: “Software” (`laptop_mac`, `text-light-primary`), “Banking” (`account_balance`, `text-light-tertiary`), “Nursing” (`medical_services`, `text-lavender-accent`).
Display “Practise for your field interview.” Body: “Answer realistic role-specific questions with Maya and get clear feedback before the real day.” Copy is centered.
Dots: step 4 of 4, last dash `bg-light-primary`. The first three dots stay `bg-light-outline-variant`.
Green primary pill “Get started” plus `rocket_launch`. Not a gold button.
Images: `bg_playful_waves.jpg`, `icon_auth_orb.jpg`, `illus_interview_prep.jpg`.

## verify-otp — Verify OTP Code

Waves opacity-55. Header is a circular back control (`bg-light-surface border-2 border-light-outline-variant`, aria “Back to sign in”) then `icon_auth_orb.jpg` at 32px plus “Voclara”. No Skip.
Centered filled `mark_chat_read` in a 64px white tile with 2px outline. Display “Enter your 6-digit code”.
Body: “We sent an SMS verification code to +92 300 1234567.” The number is `text-light-on-surface` tabular.
Card, 2px outline, label “6-digit OTP code”. Six mono boxes: values 4, 8, 2 on `bg-light-surface-container-low` with `border-2 border-light-primary`. Digit 4 is the focus cell (`bg-light-surface`, same green border, `ring-2 ring-light-primary/20`, placeholder “•”). Digits 5–6 use `border-light-outline-variant` and “•”.
Row: `schedule` plus “Resend code in 0:42”, tertiary “Edit number” in `text-light-primary`.
Green primary pill inside the card: `check_circle` plus “Verify & Sign in”, `border-b-4 border-feather-green-dark`. It is not a gold button.
Footer: green `lock` and “Passwordless sign-in. Your voice sessions stay private.”
Images are only `bg_playful_waves.jpg` and `icon_auth_orb.jpg`. Digit font is `font-mono text-mono-lg`.

## practice — Practice

Waves at opacity-45. Bottom padding for a fixed tab bar. No logo image besides the background.
Title “Practice”. Subtitle “Choose how you want to speak today.”
Three tappable cards, white, `border-2 border-light-outline-variant border-b-4` (pressable, not the green CTA):
“Talk with Maya” — green icon tile `bg-light-primary` filled `chat_bubble`, pill “10 min” on `bg-primary-soft text-light-primary`. “Relaxed English conversation on a topic you choose”.
“IELTS mock” — gold icon tile `bg-light-secondary-container`, filled `school`, pill “15 min” on `bg-gold-soft text-light-secondary`. “Parts 1, 2 and 3 with an examiner, then your estimated band”.
“Field interview” — `bg-lavender-accent` filled `work`, pill “15 min” on `bg-lavender-soft text-lavender-accent`. “Software, sales, banking, nursing or call centre”.
“Sound drills” is disabled (`aria-disabled`, `bg-light-surface-container-low`, 2px outline, no bottom border). Sky icon `bg-light-tertiary` `record_voice_over`, pill “Soon” on `bg-sky-soft text-light-tertiary`. “v / w, th, short vowels and word stress”.
“HOW IT WORKS”: 1 `bg-primary-soft` “Pick a speaking mode or exam goal”; 2 `bg-gold-soft` “Speak naturally with Maya”; 3 `bg-sky-soft` “Get your estimated band and Urdu fixes”.
Tab bar `bg-light-surface border-t-2 border-light-outline-variant`: Home, Practice (current, filled mic on `bg-primary-soft`), Progress, Profile.

## talk-setup — Talk with Maya Setup

Waves opacity-45. Back circle, 2px outline, aria “Back”. Title “Daily Conversation”.
Hero is a green card, not gold: `bg-light-primary text-light-on-primary border-b-4 border-feather-green-dark`. “Talk with Maya”. “Choose a topic or let Maya pick one for you.” Thumbnail `illus_maya_orb_hero.jpg` alt “Maya orb”, 56px, `border border-light-on-primary/20`.
“PICK A TOPIC”. Selected chip “My day” (`wb_sunny`) is `bg-primary-soft border-2 border-light-primary text-light-primary`. Unselected chips are white `border-2 border-light-outline-variant`: “Work & study”, “Hometown”, “Cricket”, “Travel”, “Technology”.
Label “Or type your own topic”. Input placeholder “e.g. Preparing for my UK visa interview”, white, `border-2 border-light-outline-variant`, focus `border-light-primary`. Placeholder colour is `text-light-outline`.
Footer panel, 2px outline, sits under the form: “HOW YOU'LL TALK” and “10 min left” in `text-light-primary`.
Segmented control on `bg-light-surface-container-low` with a 1px outline: selected “Hold to talk” is white with shadow and `text-light-primary`; “Hands-free” is `text-light-on-surface-variant`.
Green primary pill “Start session” with filled `mic` and `border-b-4 border-feather-green-dark`.
Images: `bg_playful_waves.jpg`, `illus_maya_orb_hero.jpg`. The hero card is green; topic selection uses the soft green border.

## ielts-setup — IELTS Mock Setup

Waves opacity-45. Back circle, 2px outline. Title “Exam Preparation”. No portrait image.
Hero is the gold card: `bg-light-secondary-container text-light-on-secondary-container border-b-4 border-light-secondary`. “ABOUT 15 MINUTES”. “IELTS speaking mock”. “Maya acts as a calm examiner across all three parts. Your estimated band arrives right after.”
“WHAT TO EXPECT” in a white 2px-outline card. Each step has a `bg-gold-soft text-light-secondary` icon circle.
“Part 1 · Introduction” “4–5 min” — “Short questions about you, your home, work or studies.”
“Part 2 · Cue card” “3–4 min” — “1 minute to prepare, then speak for up to 2 minutes.”
“Part 3 · Discussion” “4–5 min” — “Deeper questions linked to your Part 2 topic.”
Sky note `bg-sky-soft border border-light-tertiary/30`: “Find a quiet place. The examiner does not correct you during the mock; your estimated band and top 3 fixes come right after.”
Green primary pill “Start mock test” with filled `mic`. The gold treatment stays on the header card, not the button.

## interview-setup — Field Interview Setup

Waves opacity-45. Back circle, 2px outline. Title “Field Interview”.
Hero is lavender, no bottom border: `bg-lavender-accent text-light-on-primary`. “Interview prep”. “Maya asks 8–10 realistic questions in your field and follows up on your answers.” Image `illus_interview_prep.jpg` alt “Interview preparation badge”, 64px.
“CHOOSE YOUR FIELD”, two columns. Selected “Software” is `bg-primary-soft border-2 border-light-primary` with filled `check_circle` and `laptop_mac`.
Unselected white cards, 2px outline, muted icon wells on `bg-light-surface-container-low`: “Sales” (`trending_up`), “Banking” (`account_balance`), “Nursing” (`medical_services`), “Call centre” (`headset_mic`), “Marketing” (`campaign`).
Sky note `bg-sky-soft border border-light-tertiary/30` with `tips_and_updates`: “Answer in full sentences and use real examples from your studies or work.”
Green primary pill “Start interview” with filled `mic` and `border-b-4 border-feather-green-dark`. The lavender hero is not the button.
Images: `bg_playful_waves.jpg` and `illus_interview_prep.jpg`.
Selected field uses the soft green fill; the hero stays lavender with no bottom border.

## live-maya — Live Session — Maya

Dark screen. `html` has `class="dark"`. No waves image. Column gradient `from-dark-surface-container-low via-dark-background`.
Close control aria “End session”: `bg-dark-surface-container border border-dark-outline-variant` (1px, not the light 2px cards). Center “TALK WITH MAYA” in `text-dark-primary`, topic “My day”. Timer pill “09:42” in mono.
Orb 144px, `border-4 border-dark-primary/40`: `illus_maya_orb_hero.jpg` alt “Maya AI voice orb”. Equalizer uses `bg-dark-primary` and `bg-gold-accent`. Status “Maya is speaking”.
Maya caption, left, `bg-dark-surface-container border border-dark-outline-variant`, label `text-dark-primary`: “That sounds like a busy morning! What did you enjoy most about your classes today?”
You caption, right, `bg-dark-primary/20 border border-dark-primary/40`, label `text-gold-accent`: “I really liked our group project presentation because everyone shared ideas.”
Segmented control: selected “Hold to talk” is `bg-dark-primary text-dark-on-primary`; “Hands-free” is muted.
Mic is a 96px circle, `bg-dark-primary border-b-4 border-feather-green-dark`, filled icon. Caption “Tap close to finish and get your feedback”.
Only image is `illus_maya_orb_hero.jpg`. There is no waves background on this dark screen.

## live-ielts — Live IELTS Mock

Same dark shell and `html class="dark"`. Close aria “End mock test”. Eyebrow “IELTS-STYLE MOCK” is `text-gold-accent` (gold label, unlike Maya’s green). Topic “Travel”. Timer “11:18”.
Smaller orb, 80px, `border-2 border-gold-accent/50`: same `illus_maya_orb_hero.jpg` alt “Maya examiner orb”. “Examiner Maya is listening”.
Stepper: “Part 1” done, `text-dark-primary` with check on `border-dark-primary/40`. “Part 2” current, solid `bg-gold-accent text-light-on-secondary-container`. “Part 3” muted outline.
Cue card `bg-dark-surface-container border border-dark-outline-variant`. “CUE CARD · TRAVEL”. Gold pill `bg-gold-accent`: “Prepare 0:42”.
Prompt “Describe a memorable journey you have made.” “You should say:” then “where you went”, “how you travelled”, “who you went with”, “and explain why it was memorable”.
The cue card uses a 1px `border-dark-outline-variant`, not the light-theme 2px card border. Gold marks the current part and the prepare timer.
Mic matches live Maya: 96px `bg-dark-primary text-dark-on-primary border-b-4 border-feather-green-dark`, aria “Hold to speak”. Caption “Hold to talk when ready”.
Only image is `illus_maya_orb_hero.jpg`.

## session-result — Session Result

Waves opacity-45. Back aria “Back to home”, 2px outline circle. Centered title “Session Result”. Empty spacer on the right.
Hero card, white, 2px outline. Gold medallion `bg-gold-soft border-4 border-light-secondary-container`, number “6.5” in `text-light-on-secondary-container`. “Good progress!” “Estimated overall band · IELTS-style practice”.
“Share result” is an outline button, not the green CTA: `bg-light-surface-container-low border-2 border-light-outline-variant`, green `share` icon.
“YOUR FOUR CRITERIA” shows three bars only. “Fluency & Coherence” 7.0 green bar width 4/5. “Lexical Resource” 6.5 green bar width 3/4. “Grammar Accuracy” 6.0 in `text-light-secondary`, gold bar `bg-light-secondary-container` width 2/3.
“TOP 3 FIXES”, one card. Strikethrough error “I am working there since two years”. Green check “I have been working there for two years”.
English: “Use present perfect continuous for actions that started in the past and continue now.”
Urdu panel is gold, unlike onboarding: `bg-gold-soft border border-light-secondary-container`, rtl: جو کام ماضی میں شروع ہو کر اب بھی جاری ہو، اس کے لیے have been + ing استعمال کریں۔
Green primary pill “Practise again” plus `replay`.

## progress — Progress

Waves opacity-45. Title “Progress”. “Your estimated bands over time”. Fixed tab bar, Progress current (filled `bar_chart` on `bg-primary-soft`).
Three stat tiles, white, 2px outline: “6.5” `text-light-primary` “Avg of last 5”; “12” “Graded”; “4” `text-light-secondary` “Best streak”.
Chart card, 2px outline. “RECENT ESTIMATED BANDS” and “+0.5 this week” in `text-light-primary`.
Bars: “5.5” “12 Nov”, “6.0” “15 Nov”, “6.0” “18 Nov” are `bg-primary-soft border border-light-primary/30`. “6.5” “21 Nov” is solid `bg-light-primary`. “6.5” “Today” is gold `bg-light-secondary-container border-b-2 border-light-secondary`, label `text-light-primary`.
“HISTORY” list, 2px outline, divided by `divide-light-outline-variant`.
“IELTS-style mock” / “23 Nov · Travel”, gold circle `bg-gold-soft` `school`, band “6.5” in `text-light-primary`.
“Software interview” / “21 Nov · 12 min”, `bg-lavender-soft text-lavender-accent` `work`, band “6.5”.
Only image is `bg_playful_waves.jpg`. The chart is drawn with divs, not an image.

## profile — Profile

Waves opacity-45. Title “Profile”. Tab bar with Profile current (filled `person` on `bg-primary-soft`). No avatar photo; initial only.
Account card is green with a gold avatar: `bg-light-primary border-b-4 border-feather-green-dark`. Circle “A” on `bg-light-secondary-container`. “Ayesha Khan”. “+92 300 1234567”. Pill “Free plan” is white `bg-light-surface text-light-primary`.
Minutes card, 2px outline: “Practice minutes”, “10 min left” in `text-light-primary`, full green bar `bg-light-primary`. “Upgrade for 300 min/month and unlimited IELTS mocks.”
“LEARNING” group, 2px outline, divided. “Explanation language” / “Urdu”, icon well `bg-primary-soft` `translate`. “Level & goal” / “B1 · IELTS”, well `bg-gold-soft` `flag`.
“APP” group, same 2px outline and divider. “Plans & minutes” with gold pill “Upgrade” (`bg-light-secondary-container text-light-on-secondary-container`), icon `workspace_premium` on `bg-gold-soft`.
“Sign out” is `text-light-error` with `bg-light-error-container` `logout`. Not a filled error button and not the green CTA.
Only image is `bg_playful_waves.jpg`. The account mark is the letter “A”, not a photo.
Tab labels are Home, Practice, Progress, Profile. Inactive tabs are `text-light-on-surface-variant`.

## language — Explanation Language

Waves opacity-45. Back circle, 2px outline. Title “Explanation language”. No footer button and no logo.
Intro: “Corrections and grammar tips are explained in English and in this language.” It uses `text-light-on-surface-variant`.
Selected row “Urdu” / “اردو”: `bg-primary-soft border-2 border-light-primary`, filled `check_circle` in `text-light-primary`. Native label is also `text-light-primary` and `dir="rtl"`.
Unselected rows are white `bg-light-surface border-2 border-light-outline-variant`, native script in `text-light-on-surface-variant`.
Order: “Hindi” / “हिन्दी”, “Bengali” / “বাংলা”, “Arabic” / “العربية” (`dir="rtl" lang="ar"`), “English only” / “No translation”.
Rows are full-width `rounded-lg` with `p-gutter-md` and space-between. There is no save button on this screen.
Selection is the green soft fill and green border, not a gold border.
Only image is `bg_playful_waves.jpg`. English names sit on the left; native names sit on the right.

## level-goal — Level & Goal

Waves opacity-45. Back circle, 2px outline. Title “Level & goal”.
“YOUR NAME”. Input value “Ayesha”, placeholder “e.g. Ayesha”, white, `border-2 border-light-outline-variant`, focus `border-light-primary`.
“YOUR ENGLISH LEVEL”. Six pills: A1, A2, B2, C1, C2 are white `border-2 border-light-outline-variant`. Selected “B1” is `bg-primary-soft border-2 border-light-primary text-light-primary`.
Helper: “Intermediate. Maya matches her speaking speed and vocabulary to this level.”
“YOUR MAIN GOAL”. Selected “IELTS & speaking exams” (`school`, filled `check_circle`) uses `bg-primary-soft border-2 border-light-primary`.
Unselected, white 2px outline: “Job interviews in my field” (`work`, `text-lavender-accent`); “Daily English conversation” (`forum`, `text-light-tertiary`).
Green primary pill “Save changes”, `bg-light-primary text-light-on-primary border-b-4 border-feather-green-dark`. No gold button.
Only image is `bg_playful_waves.jpg`. Selected level and goal share the same green soft fill.

## plans — Plans & Minutes

Waves opacity-45. Close circle aria “Close”, 2px outline, not a back arrow. Centered eyebrow “VOCLARA PRO” in `text-light-primary`.
`illus_trophy_celebration.jpg` alt “Trophy celebration illustration”, 96px, `border-2 border-light-outline-variant`.
Display “Keep speaking every day”. “Unlock full IELTS-style mocks, field interviews, and Urdu feedback.”
“Starter”, white 2px outline: “60 min / month with Maya”, price “Rs 499” in `text-light-on-surface`.
“Pro” is the selected plan: `bg-primary-soft border-2 border-light-primary`. Gold badge “Most popular” sits on `bg-light-secondary-container text-light-on-secondary-container`, overlapping the top edge. “300 min / month + 4 IELTS mocks”. Price “Rs 999” in `text-light-primary`.
“Mock pack”, white 2px outline: “3 IELTS mocks · One-time”, “Rs 599”.
Green primary pill “Continue”, `border-b-4 border-feather-green-dark`. Text button “Restore purchase” in `text-light-primary`, no fill and no border.
Images: `bg_playful_waves.jpg` and `illus_trophy_celebration.jpg`. Gold is only the “Most popular” badge; the continue button stays green.
