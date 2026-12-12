// Honest band maths (PREMIUM_PLAN.md 2.2). One place decides what band the app shows:
// - Drills never count: they are 5-minute fixes on one weak spot, not a measure of level.
//   (The quick check isn't an attempt, so it never enters these numbers either.)
// - A skill's band is the average of its last 3 counted attempts, rounded the IELTS way.
// - The overall estimate appears only once all 4 skills have a band. Until then the app
//   shows the skills it has measured.
// - With little data, the estimate is shown as a range ("6.0–6.5") instead of one number.
import type { Module } from "./practice";

/** Same rounding as the server (band.ts, PRD 10.3): .25 rounds up to .5 and .75 to the next band. */
export function officialBand(scores: number[]): number {
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const whole = Math.floor(avg);
  const d = avg - whole;
  return d < 0.25 ? whole : d < 0.75 ? whole + 0.5 : whole + 1;
}

export const SKILL_ORDER: Module[] = ["listening", "reading", "writing", "speaking"];

/** The fields band maths needs from an attempt, newest first. */
export interface BandAttempt {
  module: Module;
  overall_band: number;
  created_at: string;
  context?: "practice" | "diagnostic" | "mock" | "drill" | "rewrite";
}

/** How many counted attempts a skill needs before its band is shown as one number. */
export const SURE_AFTER = 3;

export interface SkillBand {
  band: number;
  /** Counted attempts behind it (at most the last 3 are averaged). */
  samples: number;
}

export interface Estimate {
  band: number;
  /** Equal to band when there is enough data; otherwise half a band wide around it. */
  low: number;
  high: number;
  sure: boolean;
}

/**
 * Drills and essay rewrites are left out of every band, trend and estimate (a rewrite is
 * written with the feedback open, so it isn't a fair measure).
 */
export function counted<T extends BandAttempt>(attempts: T[]): T[] {
  return attempts.filter((a) => a.context !== "drill" && a.context !== "rewrite");
}

/** Band per skill from the last 3 counted attempts (attempts newest first). */
export function skillBands(attempts: BandAttempt[]): Partial<Record<Module, SkillBand>> {
  const out: Partial<Record<Module, SkillBand>> = {};
  for (const m of SKILL_ORDER) {
    const mine = counted(attempts).filter((a) => a.module === m);
    if (mine.length) out[m] = { band: officialBand(mine.slice(0, 3).map((a) => a.overall_band)), samples: mine.length };
  }
  return out;
}

/** The half-band range an average sits in: 6.25 gives 6.0–6.5. An average that lands on
 * a half band (6.5) gives the half band below it too (6.0–6.5): with little data the app
 * would rather under-promise. */
export function rangeAround(avg: number): { low: number; high: number } {
  const low = Math.floor(avg * 2) / 2;
  const high = Math.ceil(avg * 2) / 2;
  return low === high ? { low: Math.max(0, avg - 0.5), high: avg } : { low, high };
}

/** The overall estimate, or null until all 4 skills have a band. */
export function overallEstimate(skills: Partial<Record<Module, SkillBand>>): Estimate | null {
  const all = SKILL_ORDER.map((m) => skills[m]);
  if (all.some((s) => !s)) return null;
  const bands = all.map((s) => s!.band);
  const band = officialBand(bands);
  const sure = all.every((s) => s!.samples >= SURE_AFTER);
  if (sure) return { band, low: band, high: band, sure };
  const avg = bands.reduce((a, b) => a + b, 0) / bands.length;
  return { band, ...rangeAround(avg), sure };
}

/** "6.5", or "6.0–6.5" when the estimate is not sure yet. */
export function formatEstimate(e: Pick<Estimate, "low" | "high" | "band" | "sure">): string {
  return e.sure || e.low === e.high ? e.band.toFixed(1) : `${e.low.toFixed(1)}–${e.high.toFixed(1)}`;
}

/** A skill's band as text: one number once it has SURE_AFTER attempts, a range before. */
export function formatSkill(s: SkillBand): string {
  if (s.samples >= SURE_AFTER) return s.band.toFixed(1);
  const { low, high } = rangeAround(s.band);
  return `${low.toFixed(1)}–${high.toFixed(1)}`;
}

/** Bands for one skill's trend line, oldest first, drills left out. */
export function skillTrend(attempts: BandAttempt[], m: Module, last = 6): number[] {
  return counted(attempts)
    .filter((a) => a.module === m)
    .slice(0, last)
    .map((a) => a.overall_band)
    .reverse();
}
