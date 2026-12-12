import { canQueue, canSave, freshLessons, freshQueue, isNetworkError, MAX_SAVED, type QueuedSubmit, type SavedTest, withLessonAnswer, withLessonFinished, withQueued, withSaved } from "./offlineQueue";

const saved = (id: string): SavedTest => ({ id, title: id, module: "reading", savedAt: "2026-12-12T10:00:00Z", audioFiles: 0 });
const queued = (key: string, finishedAt = "2026-12-12T10:00:00Z"): QueuedSubmit => ({
  key, testId: "t", title: "T", answers: { "1": "A" }, timeSpent: 60, context: "practice", finishedAt,
});

describe("saved tests", () => {
  it("keeps the newest copy first, once", () => {
    expect(withSaved([saved("a"), saved("b")], saved("b")).map((s) => s.id)).toEqual(["b", "a"]);
  });
  it("caps how many can be saved, but a saved test can always be refreshed", () => {
    const full = Array.from({ length: MAX_SAVED }, (_, i) => saved(String(i)));
    expect(canSave(full, "new")).toBe(false);
    expect(canSave(full, "3")).toBe(true);
  });
});

describe("queued answers", () => {
  it("never queues the same attempt twice", () => {
    expect(withQueued([queued("k")], queued("k"))).toHaveLength(1);
    expect(withQueued([queued("k")], queued("j"))).toHaveLength(2);
  });
  it("drops attempts older than 30 days", () => {
    const list = [queued("old", "2026-11-01T00:00:00Z"), queued("new", "2026-12-10T00:00:00Z")];
    expect(freshQueue(list, new Date("2026-12-12T00:00:00Z")).map((q) => q.key)).toEqual(["new"]);
  });
  it("queues only everyday practice", () => {
    expect(canQueue("practice", null)).toBe(true);
    expect(canQueue("drill", undefined)).toBe(true);
    expect(canQueue("practice", "mock-1")).toBe(false);
    expect(canQueue("diagnostic", null)).toBe(false);
  });
});

it("tells a lost connection from a server refusal", () => {
  expect(isNetworkError(new TypeError("Failed to fetch"))).toBe(true);
  expect(isNetworkError({ message: "TypeError: Network request failed" })).toBe(true);
  expect(isNetworkError({ message: "pro_required" })).toBe(false);
  expect(isNetworkError(new Error("duplicate key"))).toBe(false);
});

describe("queued lessons", () => {
  const at = "2026-12-12T10:00:00Z";
  it("keeps the first answer to an item and adds new ones", () => {
    let q = withLessonAnswer([], "tfng", "TFNG", "i1", "True", at);
    q = withLessonAnswer(q, "tfng", "TFNG", "i1", "False", at);
    q = withLessonAnswer(q, "tfng", "TFNG", "i2", "Not Given", at);
    expect(q).toHaveLength(1);
    expect(q[0].answers).toEqual({ i1: "True", i2: "Not Given" });
    expect(q[0].finished).toBe(false);
  });
  it("finishing marks the lesson, or queues the finish alone", () => {
    const q = withLessonFinished(withLessonAnswer([], "a", "A", "i1", "x", at), "a", "A", at);
    expect(q[0]).toMatchObject({ finished: true, answers: { i1: "x" } });
    expect(withLessonFinished([], "b", "B", at)[0]).toMatchObject({ slug: "b", finished: true, answers: {} });
  });
  it("drops lessons older than 30 days", () => {
    const q = [...withLessonAnswer([], "old", "Old", "i", "x", "2026-10-01T00:00:00Z"), ...withLessonAnswer([], "new", "New", "i", "x", at)];
    expect(freshLessons(q, new Date("2026-12-12T12:00:00Z")).map((l) => l.slug)).toEqual(["new"]);
  });
});
