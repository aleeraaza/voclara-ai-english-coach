import type { LessonSummary } from "./lessonPlan";
import { minutesLeft, minutesToday, type SessionTask, sessionSteps } from "./sessionPlan";

const task = (kind: SessionTask["kind"], over: Partial<SessionTask> = {}): SessionTask => ({
  kind,
  test_id: `${kind}-id`,
  module: kind === "active" ? "writing" : "reading",
  title: kind,
  minutes: kind === "active" ? 40 : 5,
  skill_tag: kind === "micro" ? "reading_tfng" : null,
  done: false,
  ...over,
});
const lesson = (over: Partial<LessonSummary> = {}): LessonSummary => ({
  slug: "reading-tfng",
  module: "reading",
  area: "Question types",
  skill_tag: "reading_tfng",
  title: "True, False or Not Given",
  summary: "",
  minutes: 6,
  is_free: true,
  locked: false,
  next_drill: null,
  completed_at: null,
  try_score: null,
  try_total: 3,
  ...over,
});

it("puts the weak spot's lesson before its drill, and reviews due cards", () => {
  const steps = sessionSteps([task("micro"), task("active"), task("vocab")], [lesson()], 15);
  expect(steps.map((s) => s.kind)).toEqual(["lesson", "practice", "review"]);
  expect(steps[0].minutes).toBe(11);
  expect(steps[2].cards).toBe(15);
  expect(steps.map((s) => s.state)).toEqual(["now", "next", "next"]);
  expect(minutesLeft(steps)).toBe(11 + 40 + 5);
});

it("falls back to the drill when the lesson is done or locked, and the vocab drill with no cards", () => {
  expect(sessionSteps([task("micro")], [lesson({ completed_at: "x" })], 0)[0].kind).toBe("drill");
  expect(sessionSteps([task("micro")], [lesson({ locked: true })], 0)[0].kind).toBe("drill");
  expect(sessionSteps([task("vocab")], [], 0)[0].kind).toBe("vocabDrill");
});

it("marks done steps, moves 'now' along, and only offers swaps on unfinished, unswapped steps", () => {
  const steps = sessionSteps([task("micro", { done: true }), task("active", { swapped: true }), task("vocab")], [], 3);
  expect(steps.map((s) => s.state)).toEqual(["done", "now", "next"]);
  expect(steps.map((s) => s.canSwap)).toEqual([false, false, false]);
  expect(sessionSteps([task("vocab")], [], 0)[0].canSwap).toBe(true);
});

it("adds up today's minutes only", () => {
  const now = new Date(2026, 11, 12, 18);
  const attempts = [
    { created_at: new Date(2026, 11, 12, 9).toISOString(), time_spent_seconds: 600 },
    { created_at: new Date(2026, 11, 12, 10).toISOString(), time_spent_seconds: 840 },
    { created_at: new Date(2026, 11, 11, 10).toISOString(), time_spent_seconds: 3000 },
  ];
  expect(minutesToday(attempts, now)).toBe(24);
});

it("keeps a finished review labelled as a review once nothing is due", () => {
  const [step] = sessionSteps([task("vocab", { done: true })], [], 0, 5);
  expect([step.kind, step.cards]).toEqual(["review", 5]);
  expect(sessionSteps([task("vocab", { done: true })], [], 0, 0)[0].kind).toBe("vocabDrill");
});
