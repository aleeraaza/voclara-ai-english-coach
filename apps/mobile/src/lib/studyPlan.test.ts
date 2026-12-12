import { buildStudyPlan, gapOrder, type PlanInput } from "./studyPlan";

// The week layout itself comes from the server (tested in supabase/tests/integration.test.ts).
const base: PlanInput = {
  layout: {
    start_on: "2026-12-01",
    exam_on: "2027-01-11",
    current_week: 2,
    weeks: [
      { from: 1, to: 1, kind: "baseline", modules: [] },
      { from: 2, to: 2, kind: "skills", modules: ["speaking"] },
      { from: 3, to: 3, kind: "skills", modules: ["reading"] },
      { from: 4, to: 4, kind: "skills", modules: ["writing", "listening"] },
      { from: 5, to: 6, kind: "final", modules: [] },
    ],
  },
  target: 7,
  bandCheckDone: true,
  skills: { listening: { band: 7, samples: 3 }, reading: { band: 5.5, samples: 1 }, writing: { band: 6, samples: 1 } },
  estimate: null,
  lessons: [
    { module: "speaking", completed_at: null },
    { module: "speaking", completed_at: "x" },
    { module: "reading", completed_at: "x" },
  ],
  attempts: [
    { module: "reading", date: "2026-12-02" },
    { module: "speaking", date: "2026-12-09" },
  ],
  mocks: [],
};

it("orders skills by gap: unmeasured first, then the lowest band", () => {
  expect(gapOrder(base.skills)).toEqual(["speaking", "reading", "writing", "listening"]);
});

it("marks past, this and later weeks from the server's current week", () => {
  const plan = buildStudyPlan(base);
  expect(plan.totalWeeks).toBe(6);
  expect(plan.weeks.map((w) => w.state)).toEqual(["past", "now", "next", "next", "next"]);
  expect(plan.weeks[3].skills).toEqual(["writing", "listening"]);
  expect(plan.gap).toBe("speaking");
  expect(plan.unmeasured).toEqual(["speaking"]);
  expect(plan.onTrack).toBeNull();
});

it("counts real work: baseline attempts any time, practice only inside its week", () => {
  const [baseline, speaking, reading] = buildStudyPlan(base).weeks;
  expect([baseline.done, baseline.total]).toEqual([3, 5]); // band check + reading + speaking
  expect([speaking.done, speaking.total]).toEqual([2, 4]); // 1 lesson + 1 practice this week
  expect([reading.done, reading.total]).toEqual([1, 3]); // the lesson; the Dec 2 attempt was week 1
});

it("says when the estimate reaches the target", () => {
  expect(buildStudyPlan({ ...base, estimate: { band: 7, low: 6.5, high: 7, sure: false } }).onTrack).toBe(true);
  expect(buildStudyPlan({ ...base, estimate: { band: 6, low: 6, high: 6.5, sure: false } }).onTrack).toBe(false);
});

it("counts completed mocks in the final weeks", () => {
  const plan = buildStudyPlan({ ...base, layout: { ...base.layout, current_week: 6 }, mocks: ["2027-01-05", "2026-12-20"] });
  const final = plan.weeks.at(-1)!;
  expect([final.state, final.done, final.total]).toEqual(["now", 1, 2]);
});
