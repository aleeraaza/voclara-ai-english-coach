// The quick level check (onboarding). Questions come from the server one at a time with
// no answer; each answer is marked by check_placement_answer, and finish_placement turns
// the recorded answers into a band range (supabase/migrations/*_placement.sql).
import { useQueryClient } from "@tanstack/react-query";

import { useAuthStore } from "@/store/useAuthStore";

import { audioMime, recordingBytes } from "./recordingBytes";
import { supabase } from "./supabase";

export type PlacementKind = "vocab" | "grammar" | "reading" | "listening";

export interface PlacementItem {
  id: string;
  kind: PlacementKind;
  prompt: string;
  /** Reading: the short text shown above the question. */
  body: string | null;
  /** Listening: the sentence the device reads aloud. */
  audio_text: string | null;
  options: { key: string; text: string }[];
  number: number;
  total: number;
  /** Which tab the question belongs to (older servers leave these out). */
  section?: "listening" | "reading";
  /** Position inside the section, e.g. 2 of 5. */
  section_number?: number;
  section_total?: number;
}

/** The quick check's section for a question, even from an older server. */
export function sectionOf(item: Pick<PlacementItem, "section" | "kind">): "listening" | "reading" {
  return item.section ?? (item.kind === "listening" ? "listening" : "reading");
}

/**
 * How full each skill tab is after `answered` answers in the current question's section.
 * Listening comes first, so Reading being under way means Listening is complete.
 */
export function checkTabFill(item: PlacementItem, answeredInSection: number): Record<Skill, number> {
  const section = sectionOf(item);
  const total = item.section_total ?? item.total;
  const part = Math.min(1, answeredInSection / Math.max(1, total));
  return section === "listening"
    ? { listening: part, reading: 0, writing: 0, speaking: 0 }
    : { listening: 1, reading: part, writing: 0, speaking: 0 };
}

export interface PlacementCheck {
  correct: boolean;
  answer: string;
  explanation: string;
}

export type Skill = "listening" | "reading" | "writing" | "speaking";
export type SkillBands = Partial<Record<Skill, number>>;
export const SKILLS: Skill[] = ["listening", "reading", "writing", "speaking"];

export interface PlacementResult {
  band_low: number;
  band_high: number;
  correct: number;
  total: number;
  weak_tags: string[];
  /** Listening and Reading from the 10 questions; Writing and Speaking added by evaluatePlacement. */
  skills: SkillBands;
}

/** The short tasks graded by evaluate-placement (same text as supabase/functions/_shared/prompts/placement.ts). */
export const PLACEMENT_WRITING_TASK =
  "In 3 to 5 sentences, describe a skill you have learned and explain why it is useful to you.";
/** Asked one at a time in the speaking chat (same order as the server's PLACEMENT_SPEAKING_QUESTIONS). */
export const PLACEMENT_SPEAKING_QUESTIONS = [
  "Where do you live, and what do you like about it?",
  "Do you prefer studying in the morning or at night? Why?",
  "Tell me about a skill you would like to learn in the future.",
] as const;
export const PLACEMENT_MIN_WORDS = 25;
export const PLACEMENT_MAX_WORDS = 150;
/** The longest one spoken answer may be. */
export const PLACEMENT_SPEAK_SECONDS = 45;

export interface PlacementAiResult {
  skills: SkillBands;
  writing: { band: number } | null;
  speaking: { band: number } | null;
  /** Why the spoken answer couldn't be marked (too quiet, not English ...), if it wasn't. */
  speaking_issue: string | null;
  weak_tags: string[];
}

/** Same rounding as the server (band.ts, PRD 10.3): .25 rounds up to .5 and .75 to the next band. */
export function officialBand(scores: number[]): number {
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const whole = Math.floor(avg);
  const d = avg - whole;
  return d < 0.25 ? whole : d < 0.75 ? whole + 0.5 : whole + 1;
}

/** Overall estimate from the skills that were measured, or null if none were. */
export function overallFromSkills(skills: SkillBands): number | null {
  const bands = SKILLS.map((k) => skills[k]).filter((b): b is number => typeof b === "number");
  return bands.length ? officialBand(bands) : null;
}

/** Plain numbers: Postgres numeric values can arrive as strings. */
function toBands(raw: unknown): SkillBands {
  const out: SkillBands = {};
  for (const k of SKILLS) {
    const v = Number((raw as Record<string, unknown> | null)?.[k]);
    if (Number.isFinite(v) && v > 0) out[k] = v;
  }
  return out;
}

/**
 * Uploads the spoken answer (if any) and grades it with the paragraph (if any). Free once
 * per account; guests included.
 */
export async function evaluatePlacement(args: {
  userId: string;
  essay?: string;
  /** One per answered question, in question order. */
  recordings?: { uri: string; durationSeconds: number }[];
}): Promise<PlacementAiResult> {
  const stamp = Date.now();
  const recordings = await Promise.all(
    (args.recordings ?? []).map(async (r, i) => {
      const { body, ext } = await recordingBytes(r.uri);
      const path = `${args.userId}/placement-${stamp}-${i + 1}.${ext}`;
      const { error } = await supabase.storage.from("speaking-audio").upload(path, body, { contentType: audioMime(ext) });
      if (error) throw error;
      return { path, duration_seconds: Math.max(1, Math.round(r.durationSeconds)) };
    }),
  );
  const { data, error } = await supabase.functions.invoke("evaluate-placement", {
    body: { essay: args.essay || undefined, recordings: recordings.length ? recordings : undefined },
  });
  if (error) throw error;
  return { ...(data as PlacementAiResult), skills: toBands((data as PlacementAiResult).skills) };
}

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data as T;
}

/** Clears any earlier attempt and returns the first question. */
export const startPlacement = () => rpc<PlacementItem | null>("start_placement");

/** The next question, or null after the last one. */
export const nextPlacementItem = () => rpc<PlacementItem | null>("next_placement_item");

export const checkPlacementAnswer = (item: string, answer: string) =>
  rpc<PlacementCheck>("check_placement_answer", { p_item: item, p_answer: answer });

export async function finishPlacement(): Promise<PlacementResult> {
  const r = await rpc<PlacementResult>("finish_placement");
  return { ...r, band_low: Number(r.band_low), band_high: Number(r.band_high), skills: toBands(r.skills) };
}

/** Refreshes what the estimate feeds: the profile (placement_band) and the weaknesses. */
export function useRefreshAfterPlacement() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.session?.user.id);
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["profile", userId] });
    void queryClient.invalidateQueries({ queryKey: ["weaknesses"] });
  };
}

/** 6 and 6.5 -> "6.0–6.5". */
export function formatBandRange(low: number, high: number): string {
  return `${low.toFixed(1)}–${high.toFixed(1)}`;
}

/**
 * What the mascot says after an answer. It praises effort and streaks and never mocks a
 * wrong answer (the PRD's "encouraging coach" tone).
 */
export function feedbackLine(correct: boolean, streak: number): string {
  if (correct) {
    if (streak >= 3) return `${streak} in a row!`;
    return ["Nice!", "Correct!", "Well done!"][streak % 3];
  }
  return "Not quite. Good try!";
}

/** Where the student stands against their target, in the mascot's words. */
/** `band` is the top of the estimated range (the reveal's pill uses the same). */
export function revealLine(band: number, target: number): string {
  const gap = target - band;
  if (gap <= 0) return "You're already around your target! Let's make it rock solid.";
  if (gap <= 0.5) return "You're very close to your target. A little focus will get you there!";
  return `About ${gap.toFixed(1)} bands to go. We'll get there one day at a time.`;
}
