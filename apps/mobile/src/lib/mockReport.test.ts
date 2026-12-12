import { type MockAttempt, mockReport, mockSteps, stepAttempt } from "./mockReport";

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
  it("new mocks: four parts, three passages and both Writing tasks, Task 1 by test type", () => {
    const keys = mockSteps("academic").map((s) => s.key);
    expect(keys).toEqual([
      "listening_p1", "listening_p2", "listening_p3", "listening_p4",
      "reading_p1", "reading_p2", "reading_p3", "writing_task1", "writing_task2", "speaking",
    ]);
    expect(mockSteps("academic")[7].slug).toBe("writing-mock-1-task1-academic");
    expect(mockSteps("general")[7].slug).toBe("writing-mock-1-task1-general");
    expect(mockSteps(null)[7].slug).toBe("writing-mock-1-task1-academic");
  });
  it("older formats keep their parts", () => {
    expect(mockSteps("academic", 3).map((s) => s.key)).toEqual(["listening", "reading_p1", "reading_p2", "reading_p3", "writing_task1", "writing_task2", "speaking"]);
    expect(mockSteps("academic", 2).map((s) => s.key)).toEqual(["listening", "reading", "writing_task1", "writing_task2", "speaking"]);
    expect(mockSteps("academic", 1).map((s) => s.key)).toEqual(["listening", "reading", "writing_task2", "speaking"]);
  });
  it("finds a step's latest attempt by its test id", () => {
    const step = mockSteps("academic", 3)[2];
    const list: MockAttempt[] = [
      { id: "a", module: "reading", created_at: "2026-12-12T10:00:00Z", test_id: "t-p2" },
      { id: "b", module: "reading", created_at: "2026-12-12T11:00:00Z", test_id: "t-p2" },
      { id: "c", module: "reading", created_at: "2026-12-12T12:00:00Z", test_id: "t-p1" },
    ];
    expect(stepAttempt(step, { "reading-mock-1-p2": "t-p2" }, list)?.id).toBe("b");
    expect(stepAttempt(step, {}, list)).toBeUndefined();
  });
});
