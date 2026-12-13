// Onboarding goals (docs/ONBOARDING_PLAN.md): why they're taking IELTS, their last official
// scores, a minimum band per skill and how each skill feels. Pure helpers, so the
// onboarding, Edit goal and Home agree. The server reads the same columns to order the plan
// (skill_gap_order in migration 20261216000022).
import { officialBand } from "./exam";
import type { TestType } from "./profile";

export type Purpose = "study" | "work" | "migration" | "general";
export const PURPOSES: Purpose[] = ["study", "work", "migration", "general"];

export type Skill = "listening" | "reading" | "writing" | "speaking";
export const SKILLS: Skill[] = ["listening", "reading", "writing", "speaking"];

export type Confidence = "weak" | "ok" | "strong";
export const CONFIDENCE: Confidence[] = ["weak", "ok", "strong"];

export type SkillScores = Partial<Record<Skill, number>>;
export type SkillConfidence = Partial<Record<Skill, Confidence>>;

/** Overall targets offered in onboarding and Edit goal. */
export const TARGET_BANDS = [5.5, 6.0, 6.5, 7.0, 7.5, 8.0];
/** Per-skill minimums offered (only those at or below the target are shown). */
export const MINIMUM_BANDS = [5.0, 5.5, 6.0, 6.5, 7.0, 7.5];

/**
 * The usual test for a reason: universities ask for Academic, most migration routes for
 * General Training. Work and "just improving" depend on the employer, so no guess.
 */
export function suggestedTestType(purpose: Purpose): TestType | null {
  if (purpose === "study") return "academic";
  if (purpose === "migration") return "general";
  return null;
}

/** One half band up or down, kept between 1 and 9. A first tap starts from 6.0. */
export function stepBand(band: number | undefined, dir: 1 | -1): number {
  if (band === undefined) return 6;
  return Math.min(9, Math.max(1, band + dir * 0.5));
}

/** The overall band from last scores, the official way, once all four are known. */
export function overallFromScores(scores: SkillScores): number | null {
  const values = SKILLS.map((s) => scores[s]);
  return values.every((v) => v !== undefined) ? officialBand(values as number[]) : null;
}

/** True when all four last scores are filled in (then "how each skill feels" is skipped). */
export function hasAllScores(scores: SkillScores): boolean {
  return SKILLS.every((s) => scores[s] !== undefined);
}

/**
 * The skill the first plan starts with, sorted like skill_gap_order on the server: a skill
 * without a last score counts as furthest, then the lowest score, then the one that feels
 * weakest, then listening, reading, writing, speaking. Null when nothing tells them apart
 * (no scores, nothing marked weak or strong).
 */
export function startingSkill(scores: SkillScores, feel: SkillConfidence): Skill | null {
  const rank = (s: Skill) => (feel[s] === "weak" ? 0 : feel[s] === "strong" ? 2 : 1);
  const key = (s: Skill) => scores[s] ?? -1;
  const first = [...SKILLS].sort((a, b) => key(a) - key(b) || rank(a) - rank(b) || SKILLS.indexOf(a) - SKILLS.indexOf(b))[0];
  const informative = SKILLS.some((s) => scores[s] !== undefined || feel[s] === "weak" || feel[s] === "strong");
  return informative ? first : null;
}

/** Skills whose band is under the minimum, lowest first. */
export function belowMinimum(bands: Partial<Record<Skill, number>>, minimum: number | null): Skill[] {
  if (minimum == null) return [];
  return SKILLS.filter((s) => bands[s] !== undefined && bands[s]! < minimum).sort((a, b) => bands[a]! - bands[b]!);
}

/** Drops unset skills so the column only holds what the student entered. */
export function compactScores(scores: SkillScores): SkillScores | null {
  const out: SkillScores = {};
  for (const s of SKILLS) if (scores[s] !== undefined) out[s] = scores[s];
  return Object.keys(out).length ? out : null;
}
