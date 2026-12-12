// POST /functions/v1/evaluate-speaking
//   { test_id, recordings: [{ part: 1|2|3, path, duration_seconds }], time_spent_seconds?, context?, mock_id?,
//     followups_id? }
// followups_id names the Part 3 questions speaking-followups wrote for this attempt (5.3).
// The app uploads each answer to the private speaking-audio bucket under "<user id>/" first.
// Step 1 turns the audio into a transcript plus pronunciation measures; step 2 grades it with
// the PRD 10.2 examiner prompt. Audio itself is deleted after 30 days by cleanup-audio.
import { encodeBase64 } from "jsr:@std/encoding@1/base64";

import { checkMock, parseContext, refundCredit, takeCredit } from "../_shared/attempts.ts";
import { calculateOfficialBand, countWords, snapToHalfBand } from "../_shared/band.ts";
import { FOLLOWUPS_VALID_HOURS } from "../_shared/followups.ts";
import { getGrader } from "../_shared/grader.ts";
import { adminClient, HttpError, json, requireFullAccount, serve } from "../_shared/http.ts";
import {
  SPEAKING_PROMPT_VERSION,
  SPEAKING_SYSTEM_PROMPT,
  SPEAKING_WEAKNESS_TAGS,
  type SpeakingPartInput,
  speakingUserMessage,
  TRANSCRIBE_SYSTEM_PROMPT,
} from "../_shared/prompts/speaking.ts";
import { answerIssue, ISSUE_MESSAGES } from "../_shared/quality.ts";
import { countPauses, findFillers, paceLabel, wordsPerMinute } from "../_shared/speech.ts";

const CRITERIA = ["fluency_coherence", "lexical_resource", "grammar_accuracy", "pronunciation"] as const;
const MAX_BYTES = 10 * 1024 * 1024;
/** Fewer words than this across all recordings means silence, noise or a mic problem. */
const MIN_HEARD_WORDS = 10;

interface Recording {
  part: 1 | 2 | 3;
  path: string;
  duration_seconds: number;
}

function parseRecordings(value: unknown, userId: string): Recording[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 3) {
    throw new HttpError(400, "bad_request", "Send one to three recordings.");
  }
  return value.map((r: any) => {
    const part = Number(r?.part);
    const path = typeof r?.path === "string" ? r.path : "";
    const duration = Number(r?.duration_seconds);
    if (![1, 2, 3].includes(part)) throw new HttpError(400, "bad_request", "Bad part number.");
    // Users can only grade their own uploads.
    if (!path.startsWith(`${userId}/`) || path.includes("..")) throw new HttpError(403, "forbidden", "Not your recording.");
    if (!Number.isFinite(duration) || duration < 1 || duration > 600) {
      throw new HttpError(400, "bad_request", "Recording length is missing.");
    }
    return { part: part as 1 | 2 | 3, path, duration_seconds: Math.round(duration) };
  });
}

function mimeFor(path: string): string {
  if (path.endsWith(".webm")) return "audio/webm";
  if (path.endsWith(".aac")) return "audio/aac";
  if (path.endsWith(".wav")) return "audio/wav";
  return "audio/mp4"; // .m4a from Android and iOS
}

const asString = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const clamp100 = (v: unknown) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));

serve(async (req) => {
  const user = await requireFullAccount(req);
  const body = await req.json().catch(() => null);
  const testId = asString(body?.test_id);
  if (!testId) throw new HttpError(400, "bad_request", "test_id is required.");
  const recordings = parseRecordings(body?.recordings, user.id);
  const context = parseContext(body?.context);
  const timeSpent = Number.isInteger(body?.time_spent_seconds) ? Math.max(0, body.time_spent_seconds) : 0;

  const db = adminClient();
  const mockId = await checkMock(db, user.id, body?.mock_id);
  const { data: test, error: testErr } = await db
    .from("tests_bank")
    .select("id, module, purpose, passage_or_prompt, extra_json")
    .eq("id", testId)
    .maybeSingle();
  if (testErr) throw testErr;
  if (!test || test.module !== "speaking") throw new HttpError(404, "not_found", "Speaking task not found.");


  const extra = (test.extra_json ?? {}) as { part1?: string[]; part3?: string[]; cue?: { topic: string; bullets: string[]; explain: string } };
  // Dynamic Part 3: the questions really asked, read from the saved row (never from the app).
  let part3 = extra.part3 ?? [];
  let followupsVersion: string | null = null;
  if (typeof body?.followups_id === "string" && body.followups_id) {
    const { data: f, error: fErr } = await db
      .from("speaking_followups")
      .select("questions, prompt_version")
      .eq("id", body.followups_id)
      .eq("user_id", user.id)
      .eq("test_id", test.id)
      .gte("created_at", new Date(Date.now() - FOLLOWUPS_VALID_HOURS * 3600 * 1000).toISOString())
      .maybeSingle();
    if (fErr) throw fErr;
    if (f && Array.isArray(f.questions) && f.questions.length) {
      part3 = f.questions as string[];
      if (f.prompt_version !== "standard") followupsVersion = f.prompt_version;
    }
  }

  // Download before charging, so a missing upload costs nothing.
  const audio = await Promise.all(
    recordings.map(async (r) => {
      const { data, error } = await db.storage.from("speaking-audio").download(r.path);
      if (error || !data) throw new HttpError(400, "audio_missing", "We couldn't find your recording. Please try again.");
      if (data.size > MAX_BYTES) throw new HttpError(413, "audio_too_large", "This recording is too long.");
      return { ...r, base64: encodeBase64(new Uint8Array(await data.arrayBuffer())) };
    }),
  );

  const charged = await takeCredit(db, user.id, "speaking", context, test.purpose);
  try {
    const grader = getGrader();

    // Step 1: transcript and pronunciation measures for each recording.
    const heard = (await grader.gradeJson("transcribe", TRANSCRIBE_SYSTEM_PROMPT, [
      { text: `There are ${audio.length} recording(s), in this order: ${audio.map((a) => `Part ${a.part}`).join(", ")}.` },
      ...audio.map((a) => ({ inlineData: { mimeType: mimeFor(a.path), data: a.base64 } })),
    ])) as { recordings?: any[] };
    const heardList = Array.isArray(heard?.recordings) ? heard.recordings : [];

    const parts: (SpeakingPartInput & { pronunciation_score: number; fluency_score: number; mispronounced_words: string[] })[] =
      audio.map((a, i) => {
        const h = heardList[i] ?? {};
        const questions =
          a.part === 1
            ? extra.part1 ?? []
            : a.part === 3
              ? part3
              : [extra.cue ? `${extra.cue.topic} You should say: ${extra.cue.bullets.join("; ")}; ${extra.cue.explain}` : asString(test.passage_or_prompt)];
        return {
          part: a.part,
          questions,
          transcript: asString(h.transcript).slice(0, 6000),
          duration_seconds: a.duration_seconds,
          pronunciation_score: clamp100(h.pronunciation_score),
          fluency_score: clamp100(h.fluency_score),
          mispronounced_words: Array.isArray(h.mispronounced_words)
            ? h.mispronounced_words.filter((w: unknown) => typeof w === "string").slice(0, 5)
            : [],
        };
      });

    const fullTranscript = parts.map((p) => p.transcript).join(" ");
    const totalSeconds = parts.reduce((s, p) => s + p.duration_seconds, 0);
    if (countWords(fullTranscript.replace(/\(pause\)/gi, " ")) < MIN_HEARD_WORDS) {
      throw new HttpError(422, "no_speech", "We couldn't hear an answer. Check your microphone, speak for longer and try again.");
    }
    // Stop before the examiner call; the catch below refunds the credit.
    const issue = answerIssue(fullTranscript, parts.flatMap((p) => p.questions).join(" "));
    if (issue) throw new HttpError(422, issue, ISSUE_MESSAGES[issue].speaking);

    // Deterministic metrics from the transcript; the model's numbers are averaged by length.
    const fillers = findFillers(fullTranscript);
    const weight = (p: (typeof parts)[number]) => p.duration_seconds / Math.max(1, totalSeconds);
    const metrics = {
      words_per_minute: wordsPerMinute(fullTranscript, totalSeconds),
      long_pauses: countPauses(fullTranscript),
      filler_words: fillers,
      pronunciation_score: Math.round(parts.reduce((s, p) => s + p.pronunciation_score * weight(p), 0)),
      fluency_score: Math.round(parts.reduce((s, p) => s + p.fluency_score * weight(p), 0)),
      mispronounced_words: [...new Set(parts.flatMap((p) => p.mispronounced_words))].slice(0, 8),
      speaking_seconds: totalSeconds,
    };

    // Step 2: the examiner.
    const raw = (await grader.gradeJson("speaking", SPEAKING_SYSTEM_PROMPT, [
      {
        text: speakingUserMessage({
          parts: parts.map(({ part, questions, transcript, duration_seconds }) => ({ part, questions, transcript, duration_seconds })),
          metrics,
        }),
      },
    ])) as Record<string, any>;

    const criteria_scores = Object.fromEntries(
      CRITERIA.map((c) => [c, snapToHalfBand(Number(raw?.criteria_scores?.[c]))]),
    ) as Record<(typeof CRITERIA)[number], number>;
    const overall_band = calculateOfficialBand(Object.values(criteria_scores));
    const top_weakness_tag = (SPEAKING_WEAKNESS_TAGS as readonly string[]).includes(raw?.top_weakness_tag)
      ? raw.top_weakness_tag
      : "speaking_answer_development";

    const fixes = Array.isArray(raw?.grammar_and_vocab_fixes) ? raw.grammar_and_vocab_fixes : [];
    const drills = Array.isArray(raw?.pronunciation_drill_words) ? raw.pronunciation_drill_words : [];
    const feedback = {
      criteria_feedback: raw?.criteria_feedback ?? {},
      filler_word_analysis: { count: fillers.length, words_detected: [...new Set(fillers)] },
      grammar_and_vocab_fixes: fixes.slice(0, 15).map((f: any) => ({
        spoken_phrase: asString(f?.spoken_phrase),
        natural_upgrade: asString(f?.natural_upgrade),
        reason: asString(f?.reason),
      })),
      pronunciation_drill_words: drills.slice(0, 8).map((d: any) => ({ word: asString(d?.word), phonetic_tip: asString(d?.phonetic_tip) })),
      top_weakness_tag,
      band_8_sample_answer: asString(raw?.band_8_sample_answer),
      metrics: { ...metrics, pace: paceLabel(metrics.words_per_minute) },
      parts: parts.map((p) => ({ part: p.part, questions: p.questions, transcript: p.transcript, duration_seconds: p.duration_seconds })),
    };

    const { data: attempt, error: insertErr } = await db
      .from("user_attempts")
      .insert({
        user_id: user.id,
        test_id: test.id,
        module: "speaking",
        user_input_text: fullTranscript,
        user_audio_url: recordings.map((r) => r.path).join(","),
        overall_band,
        criteria_scores_json: criteria_scores,
        ai_feedback_json: feedback,
        prompt_version: followupsVersion ? `${SPEAKING_PROMPT_VERSION}+${followupsVersion}` : SPEAKING_PROMPT_VERSION,
        time_spent_seconds: timeSpent || totalSeconds,
        context,
        mock_id: mockId,
      })
      .select("id, overall_band, criteria_scores_json, ai_feedback_json, created_at")
      .single();
    if (insertErr) throw insertErr;

    const { error: weakErr } = await db.rpc("record_weakness", {
      p_user: user.id,
      p_module: "speaking",
      p_tag: top_weakness_tag,
      p_attempts: 1,
      p_mistakes: 1,
    });
    if (weakErr) throw weakErr;

    return json({ ...attempt, attempt_id: attempt.id });
  } catch (err) {
    if (charged) await refundCredit(db, user.id, "speaking");
    throw err;
  }
});
