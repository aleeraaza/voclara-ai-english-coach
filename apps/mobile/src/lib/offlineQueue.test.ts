import { canQueue, canSave, freshQueue, isNetworkError, MAX_SAVED, type QueuedSubmit, type SavedTest, withQueued, withSaved } from "./offlineQueue";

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
