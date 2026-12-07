// Turns the model's raw scores for the quick check's AI samples into bands. Pure functions,
// so they are unit-tested without a model or a database.
import { calculateOfficialBand, snapToHalfBand } from "./band.ts";
import { SPEAKING_WEAKNESS_TAGS } from "./prompts/speaking.ts";
import { WRITING_WEAKNESS_TAGS } from "./prompts/writing.ts";

export const WRITING_CRITERIA = ["task_response", "coherence_cohesion", "lexical_resource", "grammar_accuracy"] as const;
export const SPEAKING_CRITERIA = ["fluency_coherence", "lexical_resource", "grammar_accuracy", "pronunciation"] as const;

/** Word limits for the onboarding paragraph. */
export const PLACEMENT_MIN_WORDS = 25;
export const PLACEMENT_MAX_WORDS = 150;

export interface SampleScore {
  band: number;
  criteria: Record<string, number>;
  weakTag: string;
}

/**
 * Snaps each criterion to a half band and computes the band with the official rounding.
 * An unknown weakness tag falls back to the module's first tag.
 */
export function scoreSample(module: "writing" | "speaking", raw: unknown): SampleScore {
  const r = (raw ?? {}) as { criteria_scores?: Record<string, unknown>; top_weakness_tag?: unknown };
  const names = module === "writing" ? WRITING_CRITERIA : SPEAKING_CRITERIA;
  const tags: readonly string[] = module === "writing" ? WRITING_WEAKNESS_TAGS : SPEAKING_WEAKNESS_TAGS;
  const criteria = Object.fromEntries(names.map((c) => [c, snapToHalfBand(Number(r.criteria_scores?.[c]))]));
  const weakTag = typeof r.top_weakness_tag === "string" && tags.includes(r.top_weakness_tag) ? r.top_weakness_tag : tags[0];
  return { band: calculateOfficialBand(Object.values(criteria)), criteria, weakTag };
}
