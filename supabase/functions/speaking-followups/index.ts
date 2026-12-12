// POST /functions/v1/speaking-followups   { test_id, recording: { path, duration_seconds } }
// Dynamic Part 3 (PREMIUM_PLAN.md 5.3). Called right after Part 2 with the student's uploaded
// Part 2 answer: the examiner hears it and writes 4 Part 3 questions linked to what was said.
// The questions are saved (speaking_followups) and evaluate-speaking grades against that row,
// so the app never supplies question text. When an Azure Speech key is set, each question is
// spoken in the test's examiner voice and returned as MP3 data. No credit is taken here (the
// attempt pays when it is graded), but the student must have one, and calls are capped per day.
// Any failure here is answered with the standard questions, so Part 3 always goes on.
import { encodeBase64 } from "jsr:@std/encoding@1/base64";

import { examinerSsml, FOLLOWUP_COUNT, FOLLOWUPS_PER_DAY, cleanFollowups, mp3Ms } from "../_shared/followups.ts";
import { getGrader, providerFor } from "../_shared/grader.ts";
import { adminClient, HttpError, json, requireFullAccount, serve } from "../_shared/http.ts";
import { FOLLOWUPS_PROMPT_VERSION, FOLLOWUPS_SYSTEM_PROMPT } from "../_shared/prompts/speaking.ts";

const MAX_BYTES = 10 * 1024 * 1024;
/** Keep the student waiting at most this long for the questions. */
const GRADE_TIMEOUT_MS = 20_000;
const TTS_TIMEOUT_MS = 8_000;
const FORMAT = "audio-24khz-48kbitrate-mono-mp3";

function mimeFor(path: string): string {
  if (path.endsWith(".webm")) return "audio/webm";
  if (path.endsWith(".aac")) return "audio/aac";
  if (path.endsWith(".wav")) return "audio/wav";
  return "audio/mp4";
}

/** One question in the examiner's voice, or null (no key, timeout or error). */
async function speak(voice: string | undefined, text: string): Promise<{ data: string; ms: number } | null> {
  const key = Deno.env.get("AZURE_SPEECH_KEY");
  const region = Deno.env.get("AZURE_SPEECH_REGION");
  // The fake grader (development and tests) stays free: no speech either.
  if (!key || !region || !voice || providerFor("followups") === "fake") return null;
  try {
    const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": FORMAT,
        "User-Agent": "ielts-prep-engine",
      },
      body: examinerSsml(voice, text),
      signal: AbortSignal.timeout(TTS_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return { data: `data:audio/mpeg;base64,${encodeBase64(bytes)}`, ms: mp3Ms(bytes.length) };
  } catch {
    return null;
  }
}

serve(async (req) => {
  const user = await requireFullAccount(req);
  const body = await req.json().catch(() => null);
  const testId = typeof body?.test_id === "string" ? body.test_id : "";
  const path = typeof body?.recording?.path === "string" ? body.recording.path : "";
  if (!testId || !path) throw new HttpError(400, "bad_request", "test_id and recording are required.");
  if (!path.startsWith(`${user.id}/`) || path.includes("..")) throw new HttpError(403, "forbidden", "Not your recording.");

  const db = adminClient();
  const { data: test, error: testErr } = await db
    .from("tests_bank")
    .select("id, module, purpose, passage_or_prompt, extra_json, audio_json")
    .eq("id", testId)
    .maybeSingle();
  if (testErr) throw testErr;
  const extra = (test?.extra_json ?? {}) as { part3?: string[]; cue?: { topic: string; bullets: string[]; explain: string } };
  if (!test || test.module !== "speaking" || !extra.part3?.length) throw new HttpError(404, "not_found", "Speaking task not found.");
  const standard = extra.part3.slice(0, FOLLOWUP_COUNT);

  // Only students who can have this attempt graded get the (paid) call.
  const { data: account, error: accErr } = await db.from("users").select("plan_status, speaking_credits").eq("id", user.id).single();
  if (accErr) throw accErr;
  if (test.purpose === "mock" && account.plan_status !== "pro") throw new HttpError(402, "pro_required", "Full mock exams are part of Pro.");
  if ((account.speaking_credits ?? 0) < 1) throw new HttpError(402, "no_credits", "You're out of speaking credits.");
  const { count, error: countErr } = await db
    .from("speaking_followups")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", new Date(Date.now() - 24 * 3600 * 1000).toISOString());
  if (countErr) throw countErr;
  if ((count ?? 0) >= FOLLOWUPS_PER_DAY) throw new HttpError(429, "too_many", "Standard questions for now.");

  const { data: file, error: fileErr } = await db.storage.from("speaking-audio").download(path);
  if (fileErr || !file) throw new HttpError(400, "audio_missing", "We couldn't find your recording.");
  if (file.size > MAX_BYTES) throw new HttpError(413, "audio_too_large", "This recording is too long.");

  const cue = extra.cue
    ? `${extra.cue.topic}\nYou should say: ${extra.cue.bullets.join("; ")}\n${extra.cue.explain}`
    : String(test.passage_or_prompt ?? "");
  let questions = standard;
  let dynamic = false;
  try {
    const raw = await getGrader().gradeJson(
      "followups",
      FOLLOWUPS_SYSTEM_PROMPT,
      [
        { text: `Part 2 task card:\n${cue}\n\nStandard Part 3 questions:\n${standard.map((q) => `- ${q}`).join("\n")}\n\nThe student's Part 2 talk:` },
        { inlineData: { mimeType: mimeFor(path), data: encodeBase64(new Uint8Array(await file.arrayBuffer())) } },
      ],
      { timeoutMs: GRADE_TIMEOUT_MS },
    );
    ({ questions, dynamic } = cleanFollowups(raw, standard));
  } catch {
    // The examiner was slow or failed: carry on with the standard questions.
  }

  const { data: row, error: insErr } = await db
    .from("speaking_followups")
    .insert({ user_id: user.id, test_id: test.id, questions, prompt_version: dynamic ? FOLLOWUPS_PROMPT_VERSION : "standard" })
    .select("id")
    .single();
  if (insErr) throw insErr;

  // The standard questions already have recorded audio in the app; only new ones are spoken.
  const voice = ((test.audio_json ?? []) as { voice?: string }[]).find((l) => l.voice)?.voice;
  const audio = dynamic ? await Promise.all(questions.map((q) => speak(voice, q))) : questions.map(() => null);

  return json({ followups_id: row.id, questions, dynamic, audio });
});
