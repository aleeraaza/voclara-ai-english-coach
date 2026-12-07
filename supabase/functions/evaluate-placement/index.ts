// POST /functions/v1/evaluate-placement
//   { essay?: string, recordings?: { path, duration_seconds }[] }   (1-3 recordings)
//   (older app builds send one `recording` instead; it is treated as a list of one)
// Grades the onboarding quick check's two short samples: a 3-5 sentence paragraph and up to
// three short spoken answers (uploaded first to speaking-audio/<user id>/). Free ONCE per account, and
// guests are allowed (they do onboarding before saving their progress), so the one free
// sample is claimed before any model call and released again if grading fails.
import { encodeBase64 } from "jsr:@std/encoding@1/base64";

import { countWords } from "../_shared/band.ts";
import { getGrader } from "../_shared/grader.ts";
import { adminClient, HttpError, json, requireUser, serve } from "../_shared/http.ts";
import { PLACEMENT_MAX_WORDS, PLACEMENT_MIN_WORDS, type SampleScore, scoreSample } from "../_shared/placement.ts";
import {
  PLACEMENT_PROMPT_VERSION,
  PLACEMENT_SPEAKING_PROMPT,
  PLACEMENT_SPEAKING_QUESTION,
  PLACEMENT_SPEAKING_QUESTIONS,
  PLACEMENT_WRITING_PROMPT,
  PLACEMENT_WRITING_TASK,
} from "../_shared/prompts/placement.ts";
import { answerIssue, ISSUE_MESSAGES } from "../_shared/quality.ts";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 10 * 1024 * 1024;
const MIN_HEARD_WORDS = 10;

function mimeFor(path: string): string {
  if (path.endsWith(".webm")) return "audio/webm";
  if (path.endsWith(".aac")) return "audio/aac";
  return "audio/mp4";
}

type Outcome = { score: SampleScore } | { issue: string } | { failed: HttpError };

/** Both calls run at once, so 45 s each keeps the whole request well inside the 150 s limit. */
const QUICK = { timeoutMs: 45_000 };

/** A busy or broken examiner costs only that skill: the other one can still be marked. */
function graderFailed(err: unknown): Outcome {
  if (err instanceof HttpError && err.code.startsWith("grader_")) return { failed: err };
  throw err;
}

serve(async (req) => {
  const user = await requireUser(req);
  const body = await req.json().catch(() => null);
  const essay = typeof body?.essay === "string" ? body.essay.trim() : "";
  const recs: unknown[] = Array.isArray(body?.recordings) ? body.recordings : body?.recording ? [body.recording] : [];
  if (recs.length > PLACEMENT_SPEAKING_QUESTIONS.length) throw new HttpError(400, "bad_request", "Too many recordings.");
  if (!essay && !recs.length) throw new HttpError(400, "bad_request", "Send a paragraph, a recording or both.");

  // Check everything we can before claiming the free sample or calling the model.
  if (essay) {
    const words = countWords(essay);
    if (words < PLACEMENT_MIN_WORDS) throw new HttpError(400, "essay_too_short", `Write at least ${PLACEMENT_MIN_WORDS} words.`);
    if (words > PLACEMENT_MAX_WORDS) throw new HttpError(400, "essay_too_long", `Keep it under ${PLACEMENT_MAX_WORDS} words.`);
    const issue = answerIssue(essay, PLACEMENT_WRITING_TASK);
    if (issue) throw new HttpError(422, issue, ISSUE_MESSAGES[issue].writing);
  }

  const db = adminClient();
  const audio: { mime: string; base64: string }[] = [];
  let totalBytes = 0;
  for (const raw of recs) {
    const rec = raw as { path?: unknown; duration_seconds?: unknown } | null;
    const path = typeof rec?.path === "string" ? rec.path : "";
    const seconds = Number(rec?.duration_seconds);
    if (!path.startsWith(`${user.id}/`) || path.includes("..")) throw new HttpError(403, "forbidden", "Not your recording.");
    if (!Number.isFinite(seconds) || seconds < 3 || seconds > 90) {
      throw new HttpError(400, "bad_request", "Speak for at least a few seconds.");
    }
    const { data, error } = await db.storage.from("speaking-audio").download(path);
    if (error || !data) throw new HttpError(400, "audio_missing", "We couldn't find your recording. Please try again.");
    totalBytes += data.size;
    if (data.size > MAX_BYTES || totalBytes > MAX_TOTAL_BYTES) throw new HttpError(413, "audio_too_large", "This recording is too long.");
    audio.push({ mime: mimeFor(path), base64: encodeBase64(new Uint8Array(await data.arrayBuffer())) });
  }

  const { data: claimed, error: claimErr } = await db.rpc("claim_placement_ai", { p_user: user.id });
  if (claimErr) throw claimErr;
  if (!claimed) throw new HttpError(409, "already_used", "Your free level check has already been marked.");

  try {
    const grader = getGrader();
    const [writing, speaking] = await Promise.all([
      essay
        ? grader
            .gradeJson("placement_writing", PLACEMENT_WRITING_PROMPT, [{ text: `Student paragraph:\n${essay}` }], QUICK)
            .then((raw): Outcome => ({ score: scoreSample("writing", raw) }), graderFailed)
        : Promise.resolve(null),
      audio.length
        ? grader
            .gradeJson(
              "placement_speaking",
              PLACEMENT_SPEAKING_PROMPT,
              audio.flatMap((a, i) => [
                { text: `Answer to question ${i + 1}: "${PLACEMENT_SPEAKING_QUESTIONS[i]}"` },
                { inlineData: { mimeType: a.mime, data: a.base64 } },
              ]),
              QUICK,
            )
            .then((raw): Outcome => {
              const transcript = typeof (raw as { transcript?: unknown })?.transcript === "string"
                ? (raw as { transcript: string }).transcript
                : "";
              if (countWords(transcript.replace(/\(pause\)/gi, " ")) < MIN_HEARD_WORDS) {
                return { issue: "We couldn't hear enough of your answer. Your full band check will measure Speaking." };
              }
              const issue = answerIssue(transcript, PLACEMENT_SPEAKING_QUESTION);
              if (issue) return { issue: ISSUE_MESSAGES[issue].speaking };
              return { score: scoreSample("speaking", raw) };
            }, graderFailed)
        : Promise.resolve(null),
    ]);

    const w = writing && "score" in writing ? writing.score : null;
    const s = speaking && "score" in speaking ? speaking.score : null;
    if (!w && !s) {
      // Nothing gradable: give the free sample back so the student can try again.
      await db.rpc("release_placement_ai", { p_user: user.id });
      const failed = [writing, speaking].find((o) => o && "failed" in o);
      if (failed && "failed" in failed) throw failed.failed;
      throw new HttpError(422, "no_speech", speaking && "issue" in speaking ? speaking.issue : "We couldn't mark that. Please try again.");
    }

    const weak = [
      ...(w ? [{ module: "writing", tag: w.weakTag }] : []),
      ...(s ? [{ module: "speaking", tag: s.weakTag }] : []),
    ];
    const { data: skills, error: saveErr } = await db.rpc("save_placement_ai", {
      p_user: user.id,
      p_writing: w?.band ?? null,
      p_speaking: s?.band ?? null,
      p_weak: weak,
      p_version: PLACEMENT_PROMPT_VERSION,
    });
    if (saveErr) throw saveErr;

    return json({
      skills,
      writing: w ? { band: w.band, criteria: w.criteria } : null,
      speaking: s ? { band: s.band, criteria: s.criteria } : null,
      // Shown under the result: why a skill tile says "Not measured yet".
      speaking_issue: speaking && "issue" in speaking
        ? speaking.issue
        : [writing, speaking].some((o) => o && "failed" in o)
        ? "The examiner was busy, so one skill wasn't marked. Your full band check will measure it."
        : null,
      weak_tags: weak.map((x) => x.tag),
    });
  } catch (err) {
    if (!(err instanceof HttpError && err.code === "no_speech")) {
      await db.rpc("release_placement_ai", { p_user: user.id });
    }
    throw err;
  }
});
