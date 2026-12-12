// One short line under each of today's tasks saying why it was picked. Students follow a
// plan better when they can see the reason. Built from the same weakness rows the roadmap
// uses, so it never claims more than the data shows.
import type { Weakness } from "./practice";
import { MODULE_LABEL, tagLabel } from "./tags";
import type { RoadmapTask } from "./tests";

/** Fewer answers than this on a skill is only an early sign (same rule as Progress). */
export const EARLY_SIGN_MIN = 3;

export function taskReason(task: Pick<RoadmapTask, "kind" | "module" | "skill_tag" | "from_plan">, weaknesses: Weakness[]): string {
  if (task.from_plan && task.kind !== "vocab") {
    const plan = `This week's plan is ${MODULE_LABEL[task.module]}`;
    const known = weaknesses.some((x) => x.skill_tag === task.skill_tag && x.total_attempts >= EARLY_SIGN_MIN);
    if (task.kind === "micro") return known ? `${plan}: this is your weakest part of it.` : `${plan}. A quick drill to start.`;
    return `${plan}. Your score updates your readiness.`;
  }
  if (task.kind === "micro" && task.skill_tag) {
    const w = weaknesses.find((x) => x.skill_tag === task.skill_tag);
    if (!w) return `Builds ${tagLabel(task.skill_tag)}, a skill the test checks often.`;
    if (w.total_attempts < EARLY_SIGN_MIN) return "An early weak spot from your answers so far. This drill tells us more.";
    return `Your weakest skill right now: ${Math.round(w.accuracy_percent)}% right so far.`;
  }
  if (task.kind === "vocab") return "Quick reps for word knowledge and speed. Every section needs both.";
  const weakIn = weaknesses.some((x) => x.module === task.module && x.total_attempts >= EARLY_SIGN_MIN);
  return weakIn
    ? `Exam-style ${MODULE_LABEL[task.module]} practice, where you drop the most marks.`
    : `Exam-style ${MODULE_LABEL[task.module]} practice. Your score updates your readiness.`;
}
