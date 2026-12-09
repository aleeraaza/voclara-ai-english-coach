import { fixTarget, lessonAreas, type LessonSummary, nextLesson } from "./lessonPlan";

const lesson = (slug: string, over: Partial<LessonSummary> = {}): LessonSummary => ({
  slug,
  module: "reading",
  area: "Question types",
  skill_tag: `reading_${slug}`,
  title: slug,
  summary: "",
  minutes: 5,
  is_free: false,
  locked: false,
  next_drill: null,
  completed_at: null,
  try_score: null,
  try_total: 3,
  ...over,
});

it("groups lessons into areas in order and counts the done ones", () => {
  const areas = lessonAreas(
    [lesson("a", { completed_at: "2026-12-01" }), lesson("b"), lesson("c", { area: "Skills" }), lesson("w", { module: "writing" })],
    "reading",
  );
  expect(areas.map((a) => [a.area, a.lessons.length, a.done])).toEqual([
    ["Question types", 2, 1],
    ["Skills", 1, 0],
  ]);
});

it("continues with a weak spot first, then syllabus order, never a locked or done lesson", () => {
  const all = [lesson("a", { completed_at: "x" }), lesson("b"), lesson("c", { locked: true }), lesson("d")];
  expect(nextLesson(all, "reading")?.slug).toBe("b");
  expect(nextLesson(all, "reading", ["reading_d"])?.slug).toBe("d");
  expect(nextLesson(all, "reading", ["reading_c"])?.slug).toBe("b");
  expect(nextLesson([lesson("a", { completed_at: "x" })], "reading")).toBeNull();
});

it("Fix X opens the lesson first, unless it is done or locked", () => {
  expect(fixTarget([lesson("tfng")], "reading_tfng")).toEqual({ kind: "lesson", slug: "tfng" });
  expect(fixTarget([lesson("tfng", { completed_at: "x" })], "reading_tfng")).toEqual({ kind: "drill" });
  expect(fixTarget([lesson("tfng", { locked: true })], "reading_tfng")).toEqual({ kind: "drill" });
  expect(fixTarget([], "reading_tfng")).toEqual({ kind: "drill" });
});
