// Offline practice (PREMIUM_PLAN.md 5.9). A Reading or Listening set can be saved on the
// device: the test as get_test returns it (never the answers; they stay on the server) and,
// on phones, its recorded Listening lines as MP3 files. With no connection the test opens
// from the saved copy, and finished answers wait in an outbox until the app is back online,
// when the server marks them as usual. The web keeps saved Reading sets only (no files there).
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Directory, File, Paths } from "expo-file-system";
import { useCallback, useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";

import { signLines } from "@/features/exam/recording";

import {
  canSave,
  freshQueue,
  OFFLINE_MODULES,
  type QueuedSubmit,
  type SavedTest,
  type SyncedResult,
  withQueued,
  withSaved,
} from "./offlineQueue";
import { supabase } from "./supabase";
import type { AudioLine, TestDetail, TestResponse } from "./tests";

const INDEX_KEY = "offline:index:v1";
const OUTBOX_KEY = "offline:outbox:v1";
const SYNCED_KEY = "offline:synced:v1";
const testKey = (id: string) => `offline:test:${id}`;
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
        if (error && /fetch|network|timed? ?out/i.test(error.message ?? "")) break;
        const rest = (await readJson<QueuedSubmit[]>(OUTBOX_KEY, [])).filter((x) => x.key !== q.key);
        await writeJson(OUTBOX_KEY, rest);
        if (!error && data) {
          const r = data as { attempt_id: string; band: number };
          const synced = await syncedResults();
          await writeJson(SYNCED_KEY, [{ key: q.key, title: q.title, attemptId: r.attempt_id, band: Number(r.band) }, ...synced].slice(0, 10));
          sent += 1;
        }
      }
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
}

export function useOffline() {
  return useQuery({
    queryKey: ["offline"],
    networkMode: "always",
    queryFn: async (): Promise<OfflineState> => ({ saved: await savedList(), waiting: await outbox(), synced: await syncedResults() }),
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
      if (sent) for (const key of ["attempts", "weaknesses", "roadmap", "profile", "progress", "best-bands", "week-activity"]) void qc.invalidateQueries({ queryKey: [key] });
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
