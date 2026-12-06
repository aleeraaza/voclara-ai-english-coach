// The model only judges. Callers snap scores and compute the overall band (band.ts).
// Provider and model come from env: GRADER_PROVIDER (fake | gemini) and GEMINI_MODEL.
import { HttpError, requireEnv } from "./http.ts";

export type GradeKind = "writing" | "speaking" | "transcribe";

/** One piece of a Gemini request: text, or inline audio as base64. */
export type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

export interface Grader {
  /** Sends a system prompt and user parts; returns the model's parsed JSON object. */
  gradeJson(kind: GradeKind, systemPrompt: string, parts: Part[]): Promise<unknown>;
}

/** Google Gemini via the REST API. */
class GeminiGrader implements Grader {
  async gradeJson(_kind: GradeKind, systemPrompt: string, parts: Part[]): Promise<unknown> {
    const model = requireEnv("GEMINI_MODEL");
    const key = requireEnv("GEMINI_API_KEY");
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts }],
          generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
        }),
      },
    );
    if (!res.ok) {
      // Status only: the body can echo the student's text.
      console.error("gemini request failed", res.status);
      if (res.status === 429) {
        throw new HttpError(503, "grader_busy", "The examiner is busy right now. Please try again in a minute.");
      }
      throw new HttpError(502, "grader_unavailable", "The examiner is unavailable. Please try again in a minute.");
    }
    const body = await res.json();
    const text: unknown = body?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== "string") throw new HttpError(502, "grader_bad_output", "The examiner returned no result.");
    return parseModelJson(text);
  }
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
  gradeJson(kind: GradeKind, _systemPrompt: string, parts: Part[]): Promise<unknown> {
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

export function getGrader(): Grader {
  const provider = Deno.env.get("GRADER_PROVIDER") ?? "fake";
  if (provider === "gemini") return new GeminiGrader();
  if (provider === "fake") return new FakeGrader();
  throw new HttpError(500, "server_misconfigured", `Unknown GRADER_PROVIDER ${provider}`);
}
