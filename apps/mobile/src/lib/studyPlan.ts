// Pure helpers for the exam-date study plan (Bento design, screen 26; PREMIUM_PLAN.md 5.6).
// The server lays out the weeks (get_study_plan(), so the daily tasks follow the same plan)
// from the day the student started to their exam date:
//   week 1      format and baseline (the band check plus one counted attempt per skill)
//   middle      one skill (or two, when time is short) per week, furthest from the target first
//   last 1-2    full mocks and final review
// Weeks that have started are frozen there; later weeks adapt to today's bands.
// Progress inside a week comes from real work: lessons finished in that skill, practice
// attempts made that week, mocks completed. No projected band: the "on track" tile compares
// today's honest estimate (lib/bands.ts) with the target.
import { type Estimate, SKILL_ORDER, type SkillBand } from "./bands";
import type { LessonSummary } from "./lessonPlan";
import type { Module } from "./practice";

export type WeekKind = "baseline" | "skills" | "final";
export type WeekState = "past" | "now" | "next";

export interface PlanWeek {
  /** 1-based first and last week numbers (equal unless the row covers two weeks). */
  from: number;
  to: number;
  kind: WeekKind;
  /** The skills studied, for "skills" weeks. */
  skills: Module[];
  state: WeekState;
  done: number;
  total: number;
}

export interface StudyPlan {
  weeks: PlanWeek[];
  totalWeeks: number;
  /** Skill furthest from the target (a skill with no band yet counts as furthest). */
  gap: Module | null;
  /** Skills with no counted band yet. */
  unmeasured: Module[];
  onTrack: boolean | null;
}

/** The weeks as the server laid them out (get_study_plan()). */
export interface PlanLayout {
  start_on: string;
  exam_on: string;
  current_week: number;
  weeks: { from: number; to: number; kind: WeekKind; modules: Module[] }[];
}

export interface PlanInput {
  layout: PlanLayout;
  target: number;
  bandCheckDone: boolean;
  skills: Partial<Record<Module, SkillBand>>;
  estimate: Estimate | null;
  lessons: Pick<LessonSummary, "module" | "completed_at">[];
  /** Counted attempts (not drills), with their local dates. */
  attempts: { module: Module; date: string }[];
  /** Local dates of completed mocks. */
  mocks: string[];
}

const PRACTICE_PER_SKILL_WEEK = 2;
const MOCKS = 2;

function dayNumber(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Skills ordered by distance from the target: unmeasured first, then lowest band
 * (the same order as the server's skill_gap_order). */
export function gapOrder(skills: Partial<Record<Module, SkillBand>>): Module[] {
  return [...SKILL_ORDER].sort((a, b) => (skills[a]?.band ?? -1) - (skills[b]?.band ?? -1));
}

export function buildStudyPlan(input: PlanInput): StudyPlan {
  const { layout } = input;
  const start = dayNumber(layout.start_on);
  const thisWeek = layout.current_week;
  const totalWeeks = layout.weeks.reduce((n, w) => Math.max(n, w.to), 1);
  const order = gapOrder(input.skills);
  const unmeasured = SKILL_ORDER.filter((m) => !input.skills[m]);
  const weekOf = (date: string) => Math.floor((dayNumber(date) - start) / 7) + 1;

  const weeks = layout.weeks.map((r): PlanWeek => {
    const state: WeekState = r.to < thisWeek ? "past" : r.from <= thisWeek ? "now" : "next";
    const inRow = (date: string) => {
      const w = weekOf(date);
      return w >= r.from && w <= r.to;
    };
    let done = 0;
    let total = 0;
    if (r.kind === "baseline") {
      // The band check, then one counted attempt in each skill (any time counts).
      total = 1 + SKILL_ORDER.length;
      done = (input.bandCheckDone ? 1 : 0) + SKILL_ORDER.filter((m) => input.attempts.some((a) => a.module === m)).length;
    } else if (r.kind === "skills") {
      for (const m of r.modules) {
        const lessons = input.lessons.filter((l) => l.module === m);
        total += lessons.length + PRACTICE_PER_SKILL_WEEK;
        done += lessons.filter((l) => l.completed_at).length;
        done += Math.min(PRACTICE_PER_SKILL_WEEK, input.attempts.filter((a) => a.module === m && inRow(a.date)).length);
      }
    } else {
      total = MOCKS;
      done = Math.min(MOCKS, input.mocks.filter(inRow).length);
    }
    return { from: r.from, to: r.to, kind: r.kind, skills: r.modules, state, done, total };
  });

  const onTrack = input.estimate ? input.estimate.high >= input.target : null;
  return { weeks, totalWeeks, gap: order[0] ?? null, unmeasured, onTrack };
}
