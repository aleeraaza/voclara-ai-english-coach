# Grader calibration (PREMIUM_PLAN.md 2.4)

Checks the AI grader against a former IELTS examiner's marks on the same answers.

**Target:** the overall band within ±0.5 of the examiner in 80% or more of cases.

## Samples
- `samples/writing/*.json`: 50 Writing answers (Task 1 and Task 2), shaped like `_template.json`.
- `samples/speaking/*.json`: 30 Speaking answers, shaped like `_template.json`. The transcript
  and metrics come from the transcribe step, as the live function sees them.
- Files starting with `_` are templates and are skipped.
- Only use answers the student agreed to share. Remove names and anything personal.

## Run
- Free dry run (fake grader, checks the pipeline only):
  `npx deno run -A supabase/tests/calibration/run.ts`
- Real run (calls the model, costs money):
  `npx deno run -A --env-file=supabase/.env supabase/tests/calibration/run.ts --paid`

## When it misses the target
Look at the `bias` column: a positive bias means the grader marks too high. Tune the
calibration anchors in `supabase/functions/_shared/prompts/`, bump the prompt version, and
run again. Publish the passing result on the paywall and in the store listing.
