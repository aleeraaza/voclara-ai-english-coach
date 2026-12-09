// Pure helpers for the guided daily session (Bento design, screens 6-8). The server's
// roadmap (3 tasks a day) stays the source of truth; this turns it into the steps the
// student sees: the lesson for their weak spot before its drill, today's Writing or
// Speaking task, then vocabulary review when cards are due.
import type { LessonSummary } from "./lessonPlan";

export interface SessionTask {
  kind: "micro" | "active" | "vocab";
  test_id: string;
  module: "listening" | "reading" | "writing" | "speaking";
  title: string;
  minutes: number;
  skill_tag: string | null;
  done: boolean;
  swapped?: boolean;
}

export type StepKind = "lesson" | "drill" | "practice" | "review" | "vocabDrill";

export interface SessionStep {
  slot: 1 | 2 | 3;
  kind: StepKind;
  task: SessionTask;
  /** Set when the step opens a lesson first. */
  lesson: LessonSummary | null;
  minutes: number;
  /** Review step: cards due, or cards reviewed today once the step is done. */
  cards: number;
  done: boolean;
  state: "done" | "now" | "next";
  canSwap: boolean;
}

export function sessionSteps(tasks: SessionTask[], lessons: LessonSummary[], cardsDue: number, reviewedToday = 0): SessionStep[] {
  const steps = tasks.map((task, i): Omit<SessionStep, "state"> => {
    const slot = (i + 1) as 1 | 2 | 3;
    let kind: StepKind = task.kind === "active" ? "practice" : task.kind === "vocab" ? "vocabDrill" : "drill";
    let lesson: LessonSummary | null = null;
    let minutes = task.minutes;
    if (task.kind === "micro" && task.skill_tag && !task.done) {
      lesson = lessons.find((l) => l.skill_tag === task.skill_tag && !l.completed_at && !l.locked) ?? null;
      if (lesson) {
        kind = "lesson";
        minutes = lesson.minutes + task.minutes;
      }
    }
    // A finished review stays a review step, even once nothing is due.
    const reviewed = task.done && reviewedToday > 0;
    if (task.kind === "vocab" && (cardsDue > 0 || reviewed)) {
      kind = "review";
      minutes = Math.max(2, Math.ceil(cardsDue * 0.3));
    }
    const cards = kind !== "review" ? 0 : task.done ? reviewedToday : cardsDue;
    return { slot, kind, task, lesson, minutes, cards, done: task.done, canSwap: !task.done && !task.swapped && kind !== "review" };
  });
  const now = steps.findIndex((s) => !s.done);
  return steps.map((s, i) => ({ ...s, state: s.done ? "done" : i === now ? "now" : "next" }));
}

/** Minutes left in today's session. */
export function minutesLeft(steps: SessionStep[]): number {
  return steps.filter((s) => !s.done).reduce((sum, s) => sum + s.minutes, 0);
}

/** Total minutes spent today, from today's attempts (local day). */
export function minutesToday(attempts: { created_at: string; time_spent_seconds?: number }[], now = new Date()): number {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const secs = attempts
    .filter((a) => new Date(a.created_at).getTime() >= start)
    .reduce((sum, a) => sum + (a.time_spent_seconds ?? 0), 0);
  return Math.round(secs / 60);
}
