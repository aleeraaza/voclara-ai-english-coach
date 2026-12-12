// Offline practice (PREMIUM_PLAN.md 5.9). A Reading or Listening set can be saved on the
// device: the test as get_test returns it (never the answers; they stay on the server) and,
// on phones, its recorded Listening lines as MP3 files. With no connection the test opens
// from the saved copy, and finished answers wait in an outbox until the app is back online,
// when the server marks them as usual. The web keeps saved Reading sets only (no files there).
// Lessons too: "Save all lessons" keeps every lesson this student can open (text only), and
// Try answers made offline are marked by the server once the app is online.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Directory, File, Paths } from "expo-file-system";
import { useCallback, useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";

import { signLines } from "@/features/exam/recording";

import type { Lesson, LessonSummary } from "./lessons";
import {
  canSave,
  freshLessons,
  freshQueue,
  OFFLINE_MODULES,
  type QueuedLesson,
  type QueuedSubmit,
  type SavedLessonInfo,
  type SavedTest,
  type SyncedResult,
  withLessonAnswer,
  withLessonFinished,
  withQueued,
  withSaved,
} from "./offlineQueue";
import { supabase } from "./supabase";
import type { AudioLine, TestDetail, TestResponse } from "./tests";

const INDEX_KEY = "offline:index:v1";
const OUTBOX_KEY = "offline:outbox:v1";
const SYNCED_KEY = "offline:synced:v1";
const testKey = (id: string) => `offline:test:${id}`;
const LESSON_INDEX_KEY = "offline:lessons:v1";
const LESSON_OUTBOX_KEY = "offline:lesson-outbox:v1";
const lessonKey = (slug: string) => `offline:lesson:${slug}`;
const native = Platform.OS !== "web";

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
const writeJson = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value));

/** Whether this device can save this kind of test (Listening needs files, so phones only). */
export function canSaveModule(module: string): boolean {
  if (!(OFFLINE_MODULES as string[]).includes(module)) return false;
  return module === "reading" || native;
}

function audioDir(testId: string): Directory {
  return new Directory(Paths.document, "offline", testId);
}

export async function savedList(): Promise<SavedTest[]> {
  return readJson<SavedTest[]>(INDEX_KEY, []);
}

export async function savedTest(id: string): Promise<TestDetail | null> {
  return readJson<TestDetail | null>(testKey(id), null);
}

export class SaveError extends Error {}

/** Downloads a test (and its audio) for offline use. Needs a connection. */
export async function saveTest(id: string): Promise<SavedTest> {
  const list = await savedList();
  if (!canSave(list, id)) throw new SaveError("full");
  const { data, error } = await supabase.rpc("get_test", { p_test: id });
  if (error) throw error;
  const test = data as TestResponse | null;
  if (!test || test.locked) throw new SaveError("locked");
  if (!canSaveModule(test.module)) throw new SaveError("unsupported");
  const audio = test.audio ?? [];
  if (audio.length && native) {
    const urls = await signLines(audio);
    const dir = audioDir(id);
    if (!dir.exists) dir.create({ intermediates: true });
    for (const line of audio) {
      const file = new File(dir, `${line.id}.mp3`);
      if (!file.exists) await File.downloadFileAsync(urls[line.id], file, { idempotent: true });
    }
  }
  await writeJson(testKey(id), { ...test, audio });
  const item: SavedTest = { id, title: test.title, module: test.module, savedAt: new Date().toISOString(), audioFiles: native ? audio.length : 0 };
  await writeJson(INDEX_KEY, withSaved(await savedList(), item));
  return item;
}

export async function removeSaved(id: string): Promise<void> {
  await AsyncStorage.removeItem(testKey(id));
  await writeJson(INDEX_KEY, (await savedList()).filter((s) => s.id !== id));
  if (native) {
    const dir = audioDir(id);
    if (dir.exists) dir.delete();
  }
}

/** Keeps a saved copy current when the test is opened online. */
export async function refreshSaved(test: TestDetail): Promise<void> {
  if (await AsyncStorage.getItem(testKey(test.id))) await writeJson(testKey(test.id), test);
}

/** Local files for a saved test's recorded lines, or null when any is missing. */
export function localAudio(testId: string, lines: AudioLine[]): Record<string, string> | null {
  if (!native || !lines.length) return null;
  const dir = audioDir(testId);
  if (!dir.exists) return null;
  const out: Record<string, string> = {};
  for (const l of lines) {
    const file = new File(dir, `${l.id}.mp3`);
    if (!file.exists) return null;
    out[l.id] = file.uri;
  }
  return out;
}

/** Recorded lines to play: files on the device when saved, else short-lived links. */
export async function audioUrls(testId: string, lines: AudioLine[]): Promise<Record<string, string>> {
  return localAudio(testId, lines) ?? signLines(lines);
}

// ---- Lessons ----

export async function savedLessons(): Promise<SavedLessonInfo[]> {
  return readJson<SavedLessonInfo[]>(LESSON_INDEX_KEY, []);
}

export async function savedLesson(slug: string): Promise<Lesson | null> {
  return readJson<Lesson | null>(lessonKey(slug), null);
}

/** Saves every lesson this student can open (locked ones are skipped). Needs a connection. */
export async function saveAllLessons(): Promise<number> {
  const { data, error } = await supabase.rpc("list_lessons");
  if (error) throw error;
  const open = (data as LessonSummary[]).filter((l) => !l.locked);
  const saved: SavedLessonInfo[] = [];
  const at = new Date().toISOString();
  for (const l of open) {
    const { data: full, error: e } = await supabase.rpc("get_lesson", { p_slug: l.slug });
    if (e) throw e;
    const lesson = full as Lesson;
    if (lesson.locked) continue;
    await writeJson(lessonKey(l.slug), lesson);
    saved.push({ slug: l.slug, title: lesson.title, savedAt: at });
  }
  // Lessons no longer open (e.g. Pro ended) are removed.
  for (const old of await savedLessons()) if (!saved.some((x) => x.slug === old.slug)) await AsyncStorage.removeItem(lessonKey(old.slug));
  await writeJson(LESSON_INDEX_KEY, saved);
  return saved.length;
}

export async function removeAllLessons(): Promise<void> {
  for (const l of await savedLessons()) await AsyncStorage.removeItem(lessonKey(l.slug));
  await AsyncStorage.removeItem(LESSON_INDEX_KEY);
}

/** Keeps a saved lesson current when it is opened online (its progress changes). */
export async function refreshSavedLesson(lesson: Lesson): Promise<void> {
  if (!lesson.locked && (await AsyncStorage.getItem(lessonKey(lesson.slug)))) await writeJson(lessonKey(lesson.slug), lesson);
}

export async function lessonOutbox(): Promise<QueuedLesson[]> {
  return freshLessons(await readJson<QueuedLesson[]>(LESSON_OUTBOX_KEY, []), new Date());
}

export async function queueLessonAnswer(slug: string, title: string, itemId: string, answer: string): Promise<void> {
  const list = await readJson<QueuedLesson[]>(LESSON_OUTBOX_KEY, []);
  await writeJson(LESSON_OUTBOX_KEY, withLessonAnswer(list, slug, title, itemId, answer, new Date().toISOString()));
}

export async function queueLessonFinish(slug: string, title: string): Promise<void> {
  const list = await readJson<QueuedLesson[]>(LESSON_OUTBOX_KEY, []);
  await writeJson(LESSON_OUTBOX_KEY, withLessonFinished(list, slug, title, new Date().toISOString()));
}

const offlineError = (message?: string) => /fetch|network|timed? ?out/i.test(message ?? "");

/** Sends queued lesson answers, then finishes the lesson. Returns lessons sent; stops when offline. */
async function flushLessons(): Promise<number> {
  let sent = 0;
  for (const q of await lessonOutbox()) {
    let offline = false;
    for (const [item, answer] of Object.entries(q.answers)) {
      const { error } = await supabase.rpc("check_lesson_item", { p_item: item, p_answer: answer });
      if (error && offlineError(error.message)) {
        offline = true;
        break;
      }
    }
    if (!offline && q.finished) {
      const { error } = await supabase.rpc("complete_lesson", { p_slug: q.slug });
      if (error && offlineError(error.message)) offline = true;
    }
    if (offline) break;
    // Marked (or refused by the server, e.g. a lesson no longer open): either way it's done.
    const rest = (await readJson<QueuedLesson[]>(LESSON_OUTBOX_KEY, [])).filter((x) => x.slug !== q.slug || x.at !== q.at);
    await writeJson(LESSON_OUTBOX_KEY, rest);
    sent += 1;
  }
  return sent;
}

// ---- Answers waiting to be marked ----

export async function queueSubmit(item: QueuedSubmit): Promise<void> {
  await writeJson(OUTBOX_KEY, withQueued(await readJson<QueuedSubmit[]>(OUTBOX_KEY, []), item));
}

export async function outbox(): Promise<QueuedSubmit[]> {
  return freshQueue(await readJson<QueuedSubmit[]>(OUTBOX_KEY, []), new Date());
}

export async function syncedResults(): Promise<SyncedResult[]> {
  return readJson<SyncedResult[]>(SYNCED_KEY, []);
}

export async function clearSynced(): Promise<void> {
  await AsyncStorage.removeItem(SYNCED_KEY);
}

let flushing: Promise<number> | null = null;

/**
 * Sends waiting answers for marking, oldest first. Stops at the first failure (still
 * offline); an answer the server refuses is dropped. Returns how many were marked.
 */
export function flushOutbox(): Promise<number> {
  flushing ??= (async () => {
    let sent = 0;
    try {
      const queue = await outbox();
      for (const q of queue) {
        const { data, error } = await supabase.rpc("submit_objective_attempt", {
          p_test: q.testId,
          p_answers: q.answers,
          p_time_spent: q.timeSpent,
          p_context: q.context,
          p_mock: null,
        });
        if (error && offlineError(error.message)) break;
        const rest = (await readJson<QueuedSubmit[]>(OUTBOX_KEY, [])).filter((x) => x.key !== q.key);
        await writeJson(OUTBOX_KEY, rest);
        if (!error && data) {
          const r = data as { attempt_id: string; band: number };
          const synced = await syncedResults();
          await writeJson(SYNCED_KEY, [{ key: q.key, title: q.title, attemptId: r.attempt_id, band: Number(r.band) }, ...synced].slice(0, 10));
          sent += 1;
        }
      }
      sent += await flushLessons();
    } finally {
      flushing = null;
    }
    return sent;
  })();
  return flushing;
}

// ---- Hooks ----

export interface OfflineState {
  saved: SavedTest[];
  waiting: QueuedSubmit[];
  synced: SyncedResult[];
  lessons: SavedLessonInfo[];
  waitingLessons: QueuedLesson[];
}

export function useOffline() {
  return useQuery({
    queryKey: ["offline"],
    networkMode: "always",
    queryFn: async (): Promise<OfflineState> => ({
      saved: await savedList(),
      waiting: await outbox(),
      synced: await syncedResults(),
      lessons: await savedLessons(),
      waitingLessons: await lessonOutbox(),
    }),
  });
}

/**
 * Sends waiting answers when the app starts or comes back to the front, then refreshes
 * everything an attempt changes. Mounted once, at the root.
 */
export function useOutboxSync(signedIn: boolean) {
  const qc = useQueryClient();
  const busy = useRef(false);
  const run = useCallback(async () => {
    if (!signedIn || busy.current) return;
    busy.current = true;
    try {
      const sent = await flushOutbox();
      void qc.invalidateQueries({ queryKey: ["offline"] });
      if (sent) for (const key of ["attempts", "weaknesses", "roadmap", "profile", "progress", "best-bands", "week-activity", "lessons", "lesson"]) void qc.invalidateQueries({ queryKey: [key] });
    } finally {
      busy.current = false;
    }
  }, [qc, signedIn]);
  useEffect(() => {
    void run();
    const sub = AppState.addEventListener("change", (s) => s === "active" && void run());
    const timer = setInterval(() => void run(), 60_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [run]);
  return run;
}
