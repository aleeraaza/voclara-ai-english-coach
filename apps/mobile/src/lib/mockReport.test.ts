import { type MockAttempt, mockReport, mockSteps } from "./mockReport";

const attempts: MockAttempt[] = [
  { id: "l1", module: "listening" as const, created_at: "2026-12-12T10:00:00Z" },
  { id: "w-old", module: "writing" as const, created_at: "2026-12-12T10:30:00Z", criteria: { task_response: 4 } },
  { id: "w1", module: "writing" as const, created_at: "2026-12-12T11:00:00Z",
    criteria: { task_response: 6, coherence_cohesion: 6.5, lexical_resource: 6, grammar_accuracy: 5.5 } },
  { id: "s1", module: "speaking" as const, created_at: "2026-12-12T12:00:00Z", criteria: {} },
];

describe("mockReport", () => {
  it("finds gaps, the latest attempt and the weakest criterion", () => {
    const r = mockReport({ listening: 7, reading: 6.5, writing: 6, speaking: 6.5 }, attempts, 6.5);
    expect(r.skills.map((s) => s.module)).toEqual(["listening", "reading", "writing", "speaking"]);
    const w = r.skills.find((s) => s.module === "writing")!;
    expect(w).toMatchObject({ gap: -0.5, attemptId: "w1", weakest: { key: "grammar_accuracy", score: 5.5 } });
    expect(r.skills.find((s) => s.module === "speaking")!.weakest).toBeNull();
    expect(r.skills.find((s) => s.module === "reading")!.attemptId).toBeNull();
    expect(r.focus?.module).toBe("writing");
    expect(r.onTarget).toBe(false);
  });
  it("on target: no focus; ties go to the earlier skill", () => {
    expect(mockReport({ listening: 7, reading: 7, writing: 7, speaking: 7 }, [], 6.5)).toMatchObject({ focus: null, onTarget: true });
    expect(mockReport({ listening: 6, reading: 6, writing: 7, speaking: 7 }, [], 7).focus?.module).toBe("listening");
  });
  it("without a target, the lowest band is the focus", () => {
    const r = mockReport({ listening: 6, reading: 5.5, writing: 6, speaking: 6 }, [], null);
    expect(r.focus?.module).toBe("reading");
    expect(r.skills[0].gap).toBeNull();
    expect(r.onTarget).toBe(false);
  });
});

describe("mockSteps", () => {
  it("has both Writing tasks, with Task 1 by test type", () => {
    expect(mockSteps("academic").map((s) => s.key)).toEqual(["listening", "reading", "writing_task1", "writing_task2", "speaking"]);
    expect(mockSteps("academic")[2].slug).toBe("writing-mock-1-task1-academic");
    expect(mockSteps("general")[2].slug).toBe("writing-mock-1-task1-general");
    expect(mockSteps(null)[2].slug).toBe("writing-mock-1-task1-academic");
  });
  it("older mocks have Task 2 only, done when Writing has a band", () => {
    const steps = mockSteps("academic", 1);
    expect(steps.map((s) => s.key)).toEqual(["listening", "reading", "writing_task2", "speaking"]);
    expect(steps[2].doneKey).toBe("writing");
  });
});
