// Offline practice (PREMIUM_PLAN.md 5.9): pure helpers for saved tests and answers waiting to
// be marked. Marking stays on the server: answers sent offline wait here until the app is
// back online. Storage lives in offline.ts.
import type { Module } from "./practice";

/** Skills that can be saved: their marking needs no AI, only the server's answer key. */
export const OFFLINE_MODULES: Module[] = ["reading", "listening"];
/** Most tests a student can keep saved at once. */
export const MAX_SAVED = 12;
/** Queued answers older than this are dropped (the set may have changed). */
export const OUTBOX_MAX_DAYS = 30;

export interface SavedTest {
  id: string;
  title: string;
  module: Module;
  savedAt: string;
  /** Recorded Listening lines kept on the device (0 for Reading). */
  audioFiles: number;
}

export interface QueuedSubmit {
  /** Unique per attempt, so the same answers are only queued once. */
  key: string;
  testId: string;
  title: string;
  answers: Record<string, string>;
  timeSpent: number;
  context: "practice" | "drill";
  finishedAt: string;
}

export interface SyncedResult {
  key: string;
  title: string;
  attemptId: string;
  band: number;
}

/** Newest first; replaces an older copy of the same test. */
export function withSaved(list: SavedTest[], item: SavedTest): SavedTest[] {
  return [item, ...list.filter((s) => s.id !== item.id)];
}

export function canSave(list: SavedTest[], id: string): boolean {
  return list.some((s) => s.id === id) || list.length < MAX_SAVED;
}

/** Adds an attempt unless the same key is already waiting. */
export function withQueued(list: QueuedSubmit[], item: QueuedSubmit): QueuedSubmit[] {
  return list.some((q) => q.key === item.key) ? list : [...list, item];
}

/** Drops attempts that have waited too long. */
export function freshQueue(list: QueuedSubmit[], now: Date): QueuedSubmit[] {
  const cutoff = now.getTime() - OUTBOX_MAX_DAYS * 86_400_000;
  return list.filter((q) => new Date(q.finishedAt).getTime() >= cutoff);
}

/** True for "no connection" failures, which are worth queueing (not refusals from the server). */
export function isNetworkError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : typeof err === "object" && err && "message" in err ? String((err as { message: unknown }).message) : String(err);
  return /failed to fetch|network request failed|networkerror|load failed|fetch failed|timed? ?out/i.test(msg);
}

/** Only everyday practice can wait; band checks and mocks must be marked right away. */
export function canQueue(context: string, mockId: string | null | undefined): context is "practice" | "drill" {
  return !mockId && (context === "practice" || context === "drill");
}
