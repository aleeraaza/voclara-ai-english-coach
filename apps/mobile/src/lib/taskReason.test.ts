import { taskReason } from "./taskReason";

jest.mock("./supabase", () => ({ supabase: {} }));

const weak = (skill_tag: string, module: "reading" | "listening", accuracy_percent: number, total_attempts: number) => ({
  skill_tag,
  module,
  accuracy_percent,
  total_attempts,
});

describe("task reason line", () => {
  it("quotes the accuracy only once there is enough data", () => {
    const task = { kind: "micro" as const, module: "reading" as const, skill_tag: "reading_tfng" };
    expect(taskReason(task, [weak("reading_tfng", "reading", 42.4, 8)])).toBe("Your weakest skill right now: 42% right so far.");
    expect(taskReason(task, [weak("reading_tfng", "reading", 0, 1)])).toMatch(/early weak spot/);
  });

  it("explains practice tasks without inventing numbers", () => {
    const task = { kind: "active" as const, module: "listening" as const, skill_tag: null };
    expect(taskReason(task, [])).toMatch(/readiness/);
    expect(taskReason(task, [weak("listening_gap", "listening", 30, 5)])).toMatch(/drop the most marks/);
  });
});

it("names this week's plan when the task came from it", () => {
  const plan = { kind: "micro" as const, module: "listening" as const, skill_tag: "listening_distractors", from_plan: true };
  expect(taskReason(plan, [])).toBe("This week's plan is Listening. A quick drill to start.");
  expect(taskReason(plan, [{ skill_tag: "listening_distractors", module: "listening", accuracy_percent: 40, total_attempts: 6 }])).toBe(
    "This week's plan is Listening: this is your weakest part of it.",
  );
  expect(taskReason({ ...plan, kind: "active" }, [])).toBe("This week's plan is Listening. Your score updates your readiness.");
});
