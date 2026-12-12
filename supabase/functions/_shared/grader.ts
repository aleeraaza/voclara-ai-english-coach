// The model only judges. Callers snap scores and compute the overall band (band.ts).
// Provider and models come from env, never code:
//   GRADER_PROVIDER = fake | gemini | openai           (default for every skill)
//   GRADER_PROVIDER_WRITING / GRADER_PROVIDER_SPEAKING  (optional, override it per skill)
//   gemini: GEMINI_API_KEY, GEMINI_MODEL
//   openai: OPENAI_API_KEY, OPENAI_MODEL, OPENAI_TRANSCRIBE_MODEL, optional OPENAI_REASONING_EFFORT
// Every provider takes the same prompts and parts and returns the same JSON, so switching is
// one secret: `npx supabase secrets set GRADER_PROVIDER=openai`.
import { decodeBase64 } from "jsr:@std/encoding@1/base64";

import { HttpError, requireEnv } from "./http.ts";

export type GradeKind = "writing" | "speaking" | "transcribe" | "followups" | "placement_writing" | "placement_speaking";

/** One piece of a request: text, or inline audio as base64. */
export type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

export interface GradeOptions {
  /** Total time for this call, retries included. Edge Functions are stopped at 150 s. */
  timeoutMs?: number;
}

export interface Grader {
  /** Sends a system prompt and user parts; returns the model's parsed JSON object. */
  gradeJson(kind: GradeKind, systemPrompt: string, parts: Part[], options?: GradeOptions): Promise<unknown>;
}

/** Statuses worth another try (provider overloaded), and how long to wait before each retry. */
const RETRYABLE = new Set([500, 502, 503]);
const RETRY_WAITS_MS = [1500, 4000];
/** Default budget per call: two calls in a row (speaking) still finish well inside 150 s. */
export const DEFAULT_GRADE_TIMEOUT_MS = 60_000;

const busy = () => new HttpError(503, "grader_busy", "The examiner is busy right now. Please try again in a minute.");

/**
 * POSTs with one deadline for every try. Without a deadline a stalled request runs into the
 * platform's 150 s limit, the worker is killed, and our clean-up code (refunds, releases)
 * never runs. Overloaded answers are retried while time is left. Returns the parsed JSON body.
 */
async function postJson(
  label: string,
  url: string,
  init: () => { headers: Record<string, string>; body: BodyInit },
  deadline: number,
): Promise<unknown> {
  const send = () => {
    const { headers, body } = init(); // fresh body per try: a FormData/stream can't be re-sent
    return fetch(url, { method: "POST", headers, body, signal: AbortSignal.timeout(Math.max(1, deadline - Date.now())) });
  };
  try {
    let res = await send();
    for (const wait of RETRY_WAITS_MS) {
      if (!RETRYABLE.has(res.status) || deadline - Date.now() < wait + 5_000) break;
      await res.body?.cancel();
      await new Promise((r) => setTimeout(r, wait));
      res = await send();
    }
    if (!res.ok) {
      // Status only: the body can echo the student's text.
      console.error(`${label} request failed`, res.status);
      await res.body?.cancel();
      if (res.status === 429 || RETRYABLE.has(res.status)) throw busy();
      throw new HttpError(502, "grader_unavailable", "The examiner is unavailable. Please try again in a minute.");
    }
    return await res.json();
  } catch (err) {
    if (err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError")) {
      console.error(`${label} request timed out`);
      throw busy();
    }
    throw err;
  }
}

const deadlineFrom = (options?: GradeOptions) => Date.now() + (options?.timeoutMs ?? DEFAULT_GRADE_TIMEOUT_MS);

/** Google Gemini via the REST API. Hears audio directly (m4a/aac/webm). */
class GeminiGrader implements Grader {
  async gradeJson(_kind: GradeKind, systemPrompt: string, parts: Part[], options?: GradeOptions): Promise<unknown> {
    const model = requireEnv("GEMINI_MODEL");
    const key = requireEnv("GEMINI_API_KEY");
    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts }],
      generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
    });
    const reply = await postJson(
      "gemini",
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      () => ({ headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body }),
      deadlineFrom(options),
    );
    // deno-lint-ignore no-explicit-any
    const text: unknown = (reply as any)?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== "string") throw new HttpError(502, "grader_bad_output", "The examiner returned no result.");
    return parseModelJson(text);
  }
}

/** A word the recogniser was this unsure of (probability under ~45%) counts as unclear. */
const UNSURE_LOGPROB = -0.8;
/** Filler-heavy example text: makes the recogniser keep "um", "uh" and "like" instead of tidying them away. */
const FILLER_HINT = "Umm, let me think, like, hmm... Okay, er, here's what I, uh, think.";

/** Told to the examiner when it gets transcripts instead of audio. */
export const TRANSCRIPT_NOTE = `

NOTE: You cannot hear the audio. Each recording has already been converted to text by a speech recogniser and is given to you as "Recording N transcript". Use that text as the transcript, word for word. The recogniser does not mark pauses. Judge pronunciation only from the words it reports as unclear: if it reports none, treat the speech as clear and do not lower pronunciation.`;

/**
 * OpenAI. Its chat models accept only WAV/MP3 audio and phones record M4A, so each recording
 * is transcribed first (the transcription API takes M4A) and the examiner reads the text,
 * plus the words the recogniser was unsure of as pronunciation evidence.
 */
class OpenAIGrader implements Grader {
  async gradeJson(_kind: GradeKind, systemPrompt: string, parts: Part[], options?: GradeOptions): Promise<unknown> {
    const model = requireEnv("OPENAI_MODEL");
    const key = requireEnv("OPENAI_API_KEY");
    const deadline = deadlineFrom(options);
    const auth = { Authorization: `Bearer ${key}` };

    const hasAudio = parts.some((p) => "inlineData" in p);
    const texts: string[] = [];
    let n = 0;
    for (const p of parts) {
      if ("text" in p) {
        texts.push(p.text);
        continue;
      }
      n += 1;
      const heard = await this.transcribe(p.inlineData, auth, deadline);
      texts.push(
        `Recording ${n} transcript: ${heard.text || "(silent or not English)"}\n` +
          `Recording ${n} unclear words: ${heard.unclear.length ? heard.unclear.join(", ") : "none"}`,
      );
    }

    const effort = Deno.env.get("OPENAI_REASONING_EFFORT");
    const body = JSON.stringify({
      model,
      messages: [
        { role: "system", content: hasAudio ? systemPrompt + TRANSCRIPT_NOTE : systemPrompt },
        { role: "user", content: texts.join("\n\n") },
      ],
      response_format: { type: "json_object" },
      // Reasoning models (gpt-5 family, o-series) reject temperature; set the effort instead.
      ...(effort ? { reasoning_effort: effort } : { temperature: 0.2 }),
    });
    const reply = await postJson(
      "openai",
      "https://api.openai.com/v1/chat/completions",
      () => ({ headers: { ...auth, "Content-Type": "application/json" }, body }),
      deadline,
    );
    // deno-lint-ignore no-explicit-any
    const text: unknown = (reply as any)?.choices?.[0]?.message?.content;
    if (typeof text !== "string") throw new HttpError(502, "grader_bad_output", "The examiner returned no result.");
    return parseModelJson(text);
  }

  private async transcribe(
    audio: { mimeType: string; data: string },
    auth: Record<string, string>,
    deadline: number,
  ): Promise<{ text: string; unclear: string[] }> {
    const bytes = decodeBase64(audio.data);
    const ext = audio.mimeType.includes("webm") ? "webm" : audio.mimeType.includes("aac") ? "aac" : audio.mimeType.includes("wav") ? "wav" : "m4a";
    const reply = await postJson("openai transcribe", "https://api.openai.com/v1/audio/transcriptions", () => {
      const form = new FormData();
      form.append("model", requireEnv("OPENAI_TRANSCRIBE_MODEL"));
      form.append("response_format", "json");
      form.append("include[]", "logprobs");
      form.append("prompt", FILLER_HINT);
      form.append("file", new Blob([bytes], { type: audio.mimeType }), `answer.${ext}`);
      return { headers: auth, body: form };
    }, deadline);
    // deno-lint-ignore no-explicit-any
    const r = reply as any;
    return { text: typeof r?.text === "string" ? r.text.trim() : "", unclear: unclearWords(r?.logprobs) };
  }
}

/** Joins recogniser tokens into words and keeps those it was unsure of (max 5). */
export function unclearWords(logprobs: unknown): string[] {
  if (!Array.isArray(logprobs)) return [];
  const words: { word: string; min: number }[] = [];
  for (const t of logprobs) {
    const token = typeof t?.token === "string" ? t.token : "";
    const lp = typeof t?.logprob === "number" ? t.logprob : 0;
    if (!token) continue;
    const startsWord = /^\s/.test(token) || words.length === 0;
    const clean = token.trim();
    if (!clean) continue;
    if (startsWord) words.push({ word: clean, min: lp });
    else {
      const last = words[words.length - 1];
      last.word += clean;
      last.min = Math.min(last.min, lp);
    }
  }
  const out = words
    .filter((w) => w.min < UNSURE_LOGPROB)
    .map((w) => w.word.replace(/[^\p{L}'-]/gu, ""))
    .filter((w) => w.length > 2);
  return [...new Set(out)].slice(0, 5);
}

/** Parses model output, tolerating a stray ```json fence. */
export function parseModelJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new HttpError(502, "grader_bad_output", "The examiner returned an unreadable result.");
  }
}

/** Deterministic grader for local development and tests: no API calls, no cost. */
export class FakeGrader implements Grader {
  gradeJson(kind: GradeKind, _systemPrompt: string, parts: Part[], _options?: GradeOptions): Promise<unknown> {
    if (kind === "placement_writing") {
      return Promise.resolve({
        criteria_scores: { task_response: 6.0, coherence_cohesion: 6.5, lexical_resource: 6.0, grammar_accuracy: 5.5 },
        top_weakness_tag: "writing_spelling",
      });
    }
    if (kind === "placement_speaking") {
      return Promise.resolve({
        transcript:
          "Well, um, I live in a busy part of Lahore near the old market. I like it because everything is close, (pause) but I would change the traffic because it is very noisy at night.",
        criteria_scores: { fluency_coherence: 6.0, lexical_resource: 6.0, grammar_accuracy: 5.5, pronunciation: 6.5 },
        top_weakness_tag: "speaking_filler_words",
      });
    }
    if (kind === "followups") {
      return Promise.resolve({
        questions: [
          "Why do you think people in cities need quiet places like parks?",
          "How have the ways people spend their free time changed in recent years?",
          "Should local governments spend more money on public spaces?",
          "Do you think people will visit parks more or less in the future?",
        ],
      });
    }
    if (kind === "transcribe") {
      const audioCount = parts.filter((p) => "inlineData" in p).length;
      return Promise.resolve({
        recordings: Array.from({ length: audioCount }, (_, i) => ({
          transcript:
            i === 0
              ? "Well, um, the place I enjoy visiting most is the old city park near my house. I go there, like, twice a week. (pause) I usually walk around the lake and sometimes I meet my friends there."
              : "I think, um, people enjoy it because it is peaceful and it help them relax after work.",
          pronunciation_score: 74,
          fluency_score: 68,
          mispronounced_words: ["environment", "comfortable"],
        })),
      });
    }
    if (kind === "speaking") {
      return Promise.resolve({
        criteria_scores: { fluency_coherence: 6.0, lexical_resource: 6.0, grammar_accuracy: 5.5, pronunciation: 6.5 },
        criteria_feedback: {
          fluency_coherence: "You keep talking, but fillers like 'um' and 'like' break your flow.",
          lexical_resource: "Good everyday words; try more precise topic vocabulary.",
          grammar_accuracy: "Some tense slips, for example 'it help them'.",
          pronunciation: "Generally clear; a few words were unclear.",
        },
        filler_word_analysis: { count: 3, words_detected: ["um", "like"] },
        grammar_and_vocab_fixes: [
          { spoken_phrase: "it help them relax", natural_upgrade: "it helps them unwind", reason: "Third person singular needs -s." },
        ],
        pronunciation_drill_words: [
          { word: "environment", phonetic_tip: "Stress the second syllable: en-VY-ruhn-muhnt" },
          { word: "comfortable", phonetic_tip: "Say three syllables: KUMF-tuh-bl" },
        ],
        top_weakness_tag: "speaking_filler_words",
        band_8_sample_answer: "(Fake grader: a Band 8 sample answer appears here when a real grader is configured.)",
      });
    }
    return Promise.resolve({
      criteria_scores: { task_response: 6.0, coherence_cohesion: 6.5, lexical_resource: 6.0, grammar_accuracy: 5.5 },
      criteria_feedback: {
        task_response: "You answer both parts of the question, but your second idea needs an example.",
        coherence_cohesion: "Paragraphs are clear. Some linking words feel mechanical.",
        lexical_resource: "Good topic words; a few collocations are unnatural.",
        grammar_accuracy: "Subject-verb agreement slips in several sentences.",
      },
      line_by_line_errors: [],
      top_weakness_tag: "writing_subject_verb_agreement",
      actionable_next_step: "Check every verb after a plural subject before you submit.",
      band_8_rewrite: "(Fake grader: a Band 8 rewrite appears here when a real grader is configured.)",
    });
  }
}

/** Which skill each kind of call belongs to, for the per-skill provider settings. */
const SKILL_OF: Record<GradeKind, "WRITING" | "SPEAKING"> = {
  writing: "WRITING",
  placement_writing: "WRITING",
  speaking: "SPEAKING",
  transcribe: "SPEAKING",
  followups: "SPEAKING",
  placement_speaking: "SPEAKING",
};

/** The provider name for a kind of call: the skill's own setting, else GRADER_PROVIDER, else fake. */
export function providerFor(kind: GradeKind, env: (name: string) => string | undefined = (n) => Deno.env.get(n)): string {
  return env(`GRADER_PROVIDER_${SKILL_OF[kind]}`) || env("GRADER_PROVIDER") || "fake";
}

function providerGrader(provider: string): Grader {
  if (provider === "gemini") return new GeminiGrader();
  if (provider === "openai") return new OpenAIGrader();
  if (provider === "fake") return new FakeGrader();
  throw new HttpError(500, "server_misconfigured", `Unknown grader provider ${provider}`);
}

/**
 * Picks the provider per call, so Writing and Speaking can use different ones
 * (e.g. GRADER_PROVIDER=gemini with GRADER_PROVIDER_WRITING=openai).
 */
export function getGrader(): Grader {
  return {
    gradeJson: (kind, systemPrompt, parts, options) =>
      providerGrader(providerFor(kind)).gradeJson(kind, systemPrompt, parts, options),
  };
}
