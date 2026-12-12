// POST /functions/v1/evaluate-writing
//   { test_id, essay, time_spent_seconds, context?, mock_id?, rewrite_of? }
// Grades a Writing task (PRD 5.1, 10.1), stores the attempt and updates the weakness tracker.
// With rewrite_of (a Pro student's edited version of a marked essay, PREMIUM_PLAN.md 5.1) the
// attempt is stored as context 'rewrite': no credit, no weakness update, no band.
import { checkMock, parseContext, refundCredit, takeCredit } from "../_shared/attempts.ts";
import { calculateOfficialBand, countWords, snapToHalfBand } from "../_shared/band.ts";
import { getGrader } from "../_shared/grader.ts";
import { adminClient, HttpError, json, requireFullAccount, serve } from "../_shared/http.ts";
import {
  WRITING_PROMPT_VERSION,
  WRITING_SYSTEM_PROMPT,
  WRITING_WEAKNESS_TAGS,
  type WritingTaskType,
  writingUserMessage,
} from "../_shared/prompts/writing.ts";
import { answerIssue, ISSUE_MESSAGES } from "../_shared/quality.ts";
import { checkRewrite, rewriteRoot } from "../_shared/rewrite.ts";

const CRITERIA = ["task_response", "coherence_cohesion", "lexical_resource", "grammar_accuracy"] as const;
const MAX_ESSAY_CHARS = 8000;

function asString(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

serve(async (req) => {
  const user = await requireFullAccount(req);
  const body = await req.json().catch(() => null);
  const testId = asString(body?.test_id);
  const essay = asString(body?.essay);
  const timeSpent = Number.isInteger(body?.time_spent_seconds) ? Math.max(0, body.time_spent_seconds) : 0;
  const rewriteOf = asString(body?.rewrite_of);
  const context = parseContext(body?.context);
  if (!testId) throw new HttpError(400, "bad_request", "test_id is required.");
  if (countWords(essay) < 20) throw new HttpError(400, "essay_too_short", "Write at least 20 words before submitting.");
  if (essay.length > MAX_ESSAY_CHARS) throw new HttpError(400, "essay_too_long", "This essay is too long to grade.");

  const db = adminClient();
  const mockId = rewriteOf ? null : await checkMock(db, user.id, body?.mock_id);
  const { data: test, error: testErr } = await db
    .from("tests_bank")
    .select("id, module, purpose, test_type, passage_or_prompt, skill_tags")
    .eq("id", testId)
    .maybeSingle();
  if (testErr) throw testErr;
  if (!test || test.module !== "writing" || test.purpose === "drill") {
    throw new HttpError(404, "not_found", "Writing task not found.");
  }

  // Refuse gibberish before charging a credit or calling the model.
  const issue = answerIssue(essay, asString(test.passage_or_prompt));
  if (issue) throw new HttpError(422, issue, ISSUE_MESSAGES[issue].writing);


  // A rewrite: check the chain and Pro instead of taking a credit.
  let root: string | null = null;
  if (rewriteOf) {
    const { data: source, error: srcErr } = await db
      .from("user_attempts")
      .select("id, user_id, test_id, module, rewrite_of, user_input_text")
      .eq("id", rewriteOf)
      .maybeSingle();
    if (srcErr) throw srcErr;
    root = rewriteRoot(source, user.id, test.id);
    const [{ data: profile, error: proErr }, { count, error: countErr }] = await Promise.all([
      db.from("users").select("plan_status").eq("id", user.id).single(),
      db.from("user_attempts").select("id", { count: "exact", head: true }).eq("rewrite_of", root),
    ]);
    if (proErr) throw proErr;
    if (countErr) throw countErr;
    checkRewrite({ isPro: profile.plan_status === "pro", rewritesSoFar: count ?? 0, essay, previous: source?.user_input_text ?? "" });
  }

  const charged = rewriteOf ? false : await takeCredit(db, user.id, "writing", context, test.purpose);

  try {
    const tags: string[] = test.skill_tags ?? [];
    const taskType: WritingTaskType = tags.includes("task1")
      ? test.test_type === "general"
        ? "task1_general"
        : "task1_academic"
      : "task2";
    const wordCount = countWords(essay);

    const raw = (await getGrader().gradeJson("writing", WRITING_SYSTEM_PROMPT, [
      {
        text: writingUserMessage({
          taskType,
          promptText: asString(test.passage_or_prompt),
          essay,
          wordCount,
        }),
      },
    ])) as Record<string, any>;

    const criteria_scores = Object.fromEntries(
      CRITERIA.map((c) => [c, snapToHalfBand(Number(raw?.criteria_scores?.[c]))]),
    ) as Record<(typeof CRITERIA)[number], number>;
    const overall_band = calculateOfficialBand(Object.values(criteria_scores));
    const top_weakness_tag = (WRITING_WEAKNESS_TAGS as readonly string[]).includes(raw?.top_weakness_tag)
      ? raw.top_weakness_tag
      : "writing_task_response";

    // Only keep corrections that quote the essay, so the app can underline them.
    const errors = Array.isArray(raw?.line_by_line_errors) ? raw.line_by_line_errors : [];
    const line_by_line_errors = errors
      .filter((e: any) => typeof e?.original_segment === "string" && e.original_segment && essay.includes(e.original_segment))
      .slice(0, 30)
      .map((e: any) => ({
        original_segment: e.original_segment,
        corrected_segment: asString(e.corrected_segment),
        error_category: asString(e.error_category, "Grammar"),
        explanation: asString(e.explanation),
      }));

    const feedback = {
      criteria_feedback: raw?.criteria_feedback ?? {},
      line_by_line_errors,
      top_weakness_tag,
      actionable_next_step: asString(raw?.actionable_next_step),
      band_8_rewrite: asString(raw?.band_8_rewrite),
      word_count: wordCount,
      task_type: taskType,
    };

    const { data: attempt, error: insertErr } = await db
      .from("user_attempts")
      .insert({
        user_id: user.id,
        test_id: test.id,
        module: "writing",
        user_input_text: essay,
        overall_band,
        criteria_scores_json: criteria_scores,
        ai_feedback_json: feedback,
        prompt_version: WRITING_PROMPT_VERSION,
        time_spent_seconds: timeSpent,
        context: rewriteOf ? "rewrite" : context,
        mock_id: mockId,
        rewrite_of: root,
      })
      .select("id, overall_band, criteria_scores_json, ai_feedback_json, created_at")
      .single();
    if (insertErr) throw insertErr;

    // A rewrite was written with the feedback open, so it says nothing new about weak spots.
    if (!rewriteOf) {
      const { error: weakErr } = await db.rpc("record_weakness", {
        p_user: user.id,
        p_module: "writing",
        p_tag: top_weakness_tag,
        p_attempts: 1,
        p_mistakes: 1,
      });
      if (weakErr) throw weakErr;
    }

    return json({ ...attempt, attempt_id: attempt.id });
  } catch (err) {
    if (charged) await refundCredit(db, user.id, "writing");
    throw err;
  }
});
