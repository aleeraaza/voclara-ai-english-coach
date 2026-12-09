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
