// Data access for tests, attempts, the daily roadmap, mocks and Pro access. Answers and
// explanations never come to the app: the server marks objective tests and returns the
// review only after submission (see the practice_engine migration).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";

import { useAuthStore } from "@/store/useAuthStore";

import type { MockAttempt } from "./mockReport";
import type { Module } from "./practice";
import type { QuestionGroup } from "./questionGroups";
import { queueSubmit, refreshSaved, savedTest } from "./offline";
import { canQueue, isNetworkError } from "./offlineQueue";
import { recordingPaths } from "./speakingReplay";
import { audioMime, recordingBytes } from "./recordingBytes";
import { supabase } from "./supabase";

export type Purpose = "practice" | "diagnostic" | "drill" | "mock";
export type AttemptContext = "practice" | "diagnostic" | "mock" | "drill";

export interface TestSummary {
  id: string;
  slug: string;
  module: Module;
  purpose: Purpose;
  title: string;
  difficulty: "easy" | "medium" | "hard";
  test_type: "academic" | "general" | "both";
  is_free: boolean;
  skill_tags: string[];
  time_limit_seconds: number | null;
}

export interface QuestionOption {
  key: string;
  text: string;
}

export interface Question {
  id: string;
  number: number;
  /** match: pick a letter from a shared list (its group draws the list, map or summary). */
  type: "mcq" | "heading" | "tfng" | "gap" | "match";
  prompt: string;
  options?: QuestionOption[];
  word_limit?: number;
  skill_tag: string;
  /** The layout group this question belongs to (extra.groups, lib/questionGroups.ts). */
  group?: string;
}

export interface TranscriptLine {
  id: string;
  speaker: string;
  text: string;
}

/** One recorded line of a Listening test (no text: the student hears it). */
export interface AudioLine {
  id: string;
  speaker: string;
  path: string;
  ms: number;
}

export interface ChartData {
  kind: "bar";
  title: string;
  unit: string;
  categories: string[];
  series: { name: string; values: number[] }[];
}

export interface TestDetail {
  locked: false;
  id: string;
  slug: string;
  module: Module;
  purpose: Purpose;
  test_type: string;
  title: string;
  passage_or_prompt: string | null;
  audio_url: string | null;
  questions: Question[];
  skill_tags: string[];
  extra: {
    min_words?: number;
    chart?: ChartData;
    part1?: string[];
    part3?: string[];
    cue?: { topic: string; bullets: string[]; explain: string };
    part2_seconds?: number;
    /** Layout groups for Reading and Listening questions (lib/questionGroups.ts). */
    groups?: QuestionGroup[];
  };
  time_limit_seconds: number | null;
  transcript: TranscriptLine[];
  /** Recorded lines; empty when the test still uses the device voice. */
  audio: AudioLine[];
}

export type TestResponse = TestDetail | { locked: true; id: string; title: string; module: Module };

export interface QuestionResult {
  id: string;
  given: string;
  correct: boolean;
  answer: string;
  explanation: string;
  proof: string | null;
  segment: string | null;
  trap: string | null;
  skill_tag: string;
}

/** What the review screen needs for any module. */
export interface AttemptReview {
  attempt_id: string;
  module: Module;
  band: number;
  correct: number | null;
  total: number | null;
  criteria: Record<string, number>;
  feedback: Record<string, unknown>;
  results: QuestionResult[] | null;
  transcript: TranscriptLine[];
  passage: string | null;
  test_title: string | null;
  test_id: string | null;
  questions: Question[];
  user_input_text: string | null;
  created_at: string;
  extra: TestDetail["extra"];
  /** How the attempt was taken; "rewrite" is an edited version of a marked essay. */
  context?: AttemptContext | "rewrite";
  /** Writing: every version of this essay, oldest first (one entry when never rewritten). */
  chain?: { id: string; band: number; created_at: string }[];
  /** A rewrite: the version just before it. */
  previous?: { id: string; band: number; criteria: Record<string, number>; essay: string | null; created_at: string } | null;
}

const SUMMARY = "id, slug, module, purpose, title, difficulty, test_type, is_free, skill_tags, time_limit_seconds";

/** Practice sets of one module, in the order they were written. */
export function useTestList(module: Module, purpose: Purpose = "practice") {
  return useQuery({
    queryKey: ["tests", module, purpose],
    queryFn: async (): Promise<TestSummary[]> => {
      const { data, error } = await supabase
        .from("tests_bank")
        .select(SUMMARY)
        .eq("module", module)
        .eq("purpose", purpose)
        .order("sort_order");
      if (error) throw error;
      return data as TestSummary[];
    },
  });
}

/** Drills (5-minute fixes), optionally for one weakness tag. */
export function useDrills(tag?: string) {
  return useQuery({
    queryKey: ["drills", tag ?? "all"],
    queryFn: async (): Promise<TestSummary[]> => {
      let q = supabase.from("tests_bank").select(SUMMARY).eq("purpose", "drill").order("sort_order");
      if (tag) q = q.contains("skill_tags", [tag]);
      const { data, error } = await q;
      if (error) throw error;
      return data as TestSummary[];
    },
  });
}

export function useTest(id: string | undefined) {
  return useQuery({
    queryKey: ["test", id],
    enabled: !!id,
    staleTime: Infinity,
    // Runs even with no connection, so a saved copy can open (lib/offline.ts).
    networkMode: "offlineFirst",
    queryFn: async (): Promise<TestResponse | null> => {
      const { data, error } = await supabase.rpc("get_test", { p_test: id });
      if (error) {
        const saved = isNetworkError(error) ? await savedTest(id!) : null;
        if (saved) return saved;
        throw error;
      }
      const t = data as TestResponse | null;
      if (t && !t.locked) {
        const full = { ...t, audio: t.audio ?? [] };
        void refreshSaved(full);
        return full;
      }
      return t;
    },
  });
}

/** Recorded lines of a test, for the review's replay button (empty when there are none). */
export function useTestAudio(testId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: ["test-audio", testId],
    enabled: !!testId && enabled,
    staleTime: Infinity,
    queryFn: async (): Promise<AudioLine[]> => {
      const { data, error } = await supabase.rpc("get_test_audio", { p_test: testId });
      if (error) throw error;
      return (data as AudioLine[] | null) ?? [];
    },
  });
}

/** Tests by slug (band check and mock sets). */
export function useTestsBySlug(slugs: string[]) {
  return useQuery({
    queryKey: ["tests-by-slug", slugs.join(",")],
    queryFn: async (): Promise<Record<string, TestSummary>> => {
      const { data, error } = await supabase.from("tests_bank").select(SUMMARY).in("slug", slugs);
      if (error) throw error;
      return Object.fromEntries((data as TestSummary[]).map((t) => [t.slug, t]));
    },
  });
}

/** Turns an Edge Function / RPC error into a message the student can act on. */
export async function apiErrorMessage(err: unknown): Promise<{ code: string; message: string }> {
  if (err instanceof FunctionsHttpError) {
    try {
      const body = await err.context.json();
      // Our functions always send { error, message }. Without `error` the platform answered
      // (time or memory limit, e.g. 546 WORKER_LIMIT): its text isn't meant for students.
      if (typeof body?.error !== "string") {
        return { code: "server_busy", message: "Our servers are busy right now. Please try again in a minute." };
      }
      return { code: body.error, message: body?.message ?? "Something went wrong. Please try again." };
    } catch {
      return { code: "error", message: "Something went wrong. Please try again." };
    }
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("pro_required")) return { code: "pro_required", message: "This set is part of Pro." };
  if (/fetch|network/i.test(msg)) return { code: "network", message: "You're offline. Check your connection and try again." };
  return { code: "error", message: "Something went wrong. Please try again." };
}

function useInvalidateAfterAttempt() {
  const qc = useQueryClient();
  return () => {
    for (const key of ["attempts", "weaknesses", "roadmap", "profile", "band-check", "mock", "progress", "best-bands", "week-activity"]) {
      void qc.invalidateQueries({ queryKey: [key] });
    }
  };
}

export interface SubmitArgs {
  testId: string;
  context: AttemptContext;
  mockId?: string | null;
  timeSpent: number;
}

export type ObjectiveResult = { queued: false; attempt_id: string; band: number } | { queued: true };

/**
 * Marks Reading and Listening answers on the server. With no connection, everyday practice
 * waits in the offline outbox and is marked when the app is back online ({ queued: true }).
 */
export function useSubmitObjective() {
  const done = useInvalidateAfterAttempt();
  const qc = useQueryClient();
  return useMutation({
    networkMode: "offlineFirst",
    mutationFn: async (args: SubmitArgs & { answers: Record<string, string>; title?: string }): Promise<ObjectiveResult> => {
      const { data, error } = await supabase.rpc("submit_objective_attempt", {
        p_test: args.testId,
        p_answers: args.answers,
        p_time_spent: args.timeSpent,
        p_context: args.context,
        p_mock: args.mockId ?? null,
      });
      if (error) {
        if (isNetworkError(error) && canQueue(args.context, args.mockId)) {
          await queueSubmit({
            key: `${args.testId}-${Date.now()}`,
            testId: args.testId,
            title: args.title ?? "",
            answers: args.answers,
            timeSpent: args.timeSpent,
            context: args.context,
            finishedAt: new Date().toISOString(),
          });
          void qc.invalidateQueries({ queryKey: ["offline"] });
          return { queued: true };
        }
        throw error;
      }
      const r = data as { attempt_id: string; band: number };
      return { queued: false, ...r };
    },
    onSuccess: (r) => {
      if (!r.queued) done();
    },
  });
}

export function useEvaluateWriting() {
  const done = useInvalidateAfterAttempt();
  return useMutation({
    // rewriteOf: send an edited version of a marked essay (Pro; never counted towards bands).
    mutationFn: async (args: SubmitArgs & { essay: string; rewriteOf?: string | null }) => {
      const { data, error } = await supabase.functions.invoke("evaluate-writing", {
        body: {
          test_id: args.testId,
          essay: args.essay,
          time_spent_seconds: args.timeSpent,
          context: args.context,
          mock_id: args.mockId ?? null,
          ...(args.rewriteOf ? { rewrite_of: args.rewriteOf } : {}),
        },
      });
      if (error) throw error;
      return data as { attempt_id: string; overall_band: number };
    },
    onSuccess: done,
  });
}

export interface RecordedPart {
  part: 1 | 2 | 3;
  uri: string;
  durationSeconds: number;
  /** Set once uploaded (Part 2 goes up early for the follow-up questions). */
  path?: string;
}

/** Uploads each recording to "<user id>/<random>.<ext>" in the private bucket. */
/** Uploads one answer to the student's private folder; returns its storage path. */
async function uploadRecording(userId: string, p: RecordedPart): Promise<string> {
  if (p.path) return p.path;
  const { body, ext } = await recordingBytes(p.uri);
  const path = `${userId}/${Date.now()}-${p.part}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from("speaking-audio").upload(path, body, { contentType: audioMime(ext) });
  if (error) throw error;
  return path;
}

async function uploadRecordings(userId: string, parts: RecordedPart[]) {
  return Promise.all(
    parts.map(async (p) => ({ part: p.part, path: await uploadRecording(userId, p), duration_seconds: Math.max(1, Math.round(p.durationSeconds)) })),
  );
}

/** The examiner's Part 3 questions, written from the student's Part 2 answer (PREMIUM_PLAN.md 5.3). */
export interface Followups {
  followupsId: string;
  questions: string[];
  /** False when the server fell back to the standard questions. */
  dynamic: boolean;
  /** Each question in the examiner's voice (MP3 data URL and length), or null for the device voice. */
  audio: ({ data: string; ms: number } | null)[];
}

/**
 * Uploads Part 2 and asks for follow-up questions. Returns the upload path (so grading
 * doesn't upload it again) and the questions, or null questions on any failure or after
 * `timeoutMs`: Part 3 then uses the standard questions.
 */
export async function fetchFollowups(testId: string, part2: RecordedPart, timeoutMs = 25_000): Promise<{ path: string | null; followups: Followups | null }> {
  const userId = useAuthStore.getState().session?.user.id;
  if (!userId) return { path: null, followups: null };
  let path: string | null = null;
  const work = (async () => {
    path = await uploadRecording(userId, part2);
    const { data, error } = await supabase.functions.invoke("speaking-followups", {
      body: { test_id: testId, recording: { path, duration_seconds: Math.max(1, Math.round(part2.durationSeconds)) } },
    });
    if (error || !Array.isArray(data?.questions) || data.questions.length < 3) return null;
    return {
      followupsId: String(data.followups_id),
      questions: data.questions as string[],
      dynamic: data.dynamic === true,
      audio: Array.isArray(data.audio) ? data.audio : [],
    } satisfies Followups;
  })().catch(() => null);
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs));
  const followups = await Promise.race([work, timeout]);
  return { path, followups };
}

export function useEvaluateSpeaking() {
  const done = useInvalidateAfterAttempt();
  const userId = useAuthStore((s) => s.session?.user.id);
  return useMutation({
    mutationFn: async (args: SubmitArgs & { parts: RecordedPart[]; followupsId?: string | null }) => {
      if (!userId) throw new Error("Not signed in");
      const recordings = await uploadRecordings(userId, args.parts);
      const { data, error } = await supabase.functions.invoke("evaluate-speaking", {
        body: {
          test_id: args.testId,
          recordings,
          time_spent_seconds: args.timeSpent,
          context: args.context,
          mock_id: args.mockId ?? null,
          followups_id: args.followupsId ?? null,
        },
      });
      if (error) throw error;
      return data as { attempt_id: string; overall_band: number };
    },
    onSuccess: done,
  });
}

export function useAttemptReview(id: string | undefined) {
  return useQuery({
    queryKey: ["review", id],
    enabled: !!id,
    staleTime: Infinity,
    queryFn: async (): Promise<AttemptReview | null> => {
      const { data, error } = await supabase.rpc("get_attempt_review", { p_attempt: id });
      if (error) throw error;
      if (!data) return null;
      const r = data as AttemptReview & { band: number | string };
      return { ...r, band: Number(r.band), transcript: r.transcript ?? [], questions: r.questions ?? [], extra: r.extra ?? {} };
    },
  });
}

/** Best band and attempt count per test, for list badges. */
export function useBestBands() {
  const userId = useAuthStore((s) => s.session?.user.id);
  return useQuery({
    queryKey: ["best-bands", userId],
    enabled: !!userId,
    queryFn: async (): Promise<Record<string, { best: number; count: number; lastId: string }>> => {
      const { data, error } = await supabase
        .from("user_attempts")
        .select("id, test_id, overall_band, created_at")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      const out: Record<string, { best: number; count: number; lastId: string }> = {};
      for (const a of data) {
        if (!a.test_id) continue;
        const band = Number(a.overall_band);
        const cur = out[a.test_id];
        if (!cur) out[a.test_id] = { best: band, count: 1, lastId: a.id };
        else {
          cur.best = Math.max(cur.best, band);
          cur.count += 1;
        }
      }
      return out;
    },
  });
}

// ---------------------------------------------------------------------------------------
// Daily roadmap (PRD Flow 3)

export interface RoadmapTask {
  kind: "micro" | "active" | "vocab";
  test_id: string;
  module: Module;
  title: string;
  minutes: number;
  skill_tag: string | null;
  done: boolean;
  /** Picked for this week's skills in the study plan. */
  from_plan?: boolean;
}

export interface Roadmap {
  roadmap_date: string;
  tasks: RoadmapTask[];
  completed_count: number;
  is_completed: boolean;
}

export function useRoadmap(enabled = true) {
  const userId = useAuthStore((s) => s.session?.user.id);
  return useQuery({
    queryKey: ["roadmap", userId],
    enabled: !!userId && enabled,
    queryFn: async (): Promise<Roadmap> => {
      const { data, error } = await supabase.rpc("get_today_roadmap");
      if (error) throw error;
      const r = data as Record<string, any>;
      const tasks = [r.task_1_json, r.task_2_json, r.task_3_json].filter((t) => t && t.test_id) as RoadmapTask[];
      return { roadmap_date: r.roadmap_date, tasks, completed_count: r.completed_count, is_completed: r.is_completed };
    },
  });
}

// ---------------------------------------------------------------------------------------
// Band check (PRD Flow 2)

export const BAND_CHECK_ORDER: { module: Module; slug: string }[] = [
  { module: "listening", slug: "listening-diagnostic" },
  { module: "reading", slug: "reading-diagnostic" },
  { module: "writing", slug: "writing-diagnostic" },
  { module: "speaking", slug: "speaking-diagnostic" },
];

export interface DiagnosticAttempt {
  id: string;
  module: Module;
  overall_band: number;
}

/** Latest band-check attempt per module. */
export function useBandCheck() {
  const userId = useAuthStore((s) => s.session?.user.id);
  return useQuery({
    queryKey: ["band-check", userId],
    enabled: !!userId,
    queryFn: async (): Promise<Partial<Record<Module, DiagnosticAttempt>>> => {
      const { data, error } = await supabase
        .from("user_attempts")
        .select("id, module, overall_band, created_at")
        .eq("context", "diagnostic")
        .order("created_at", { ascending: false });
      if (error) throw error;
      const out: Partial<Record<Module, DiagnosticAttempt>> = {};
      for (const a of data) {
        const m = a.module as Module;
        if (!out[m]) out[m] = { id: a.id, module: m, overall_band: Number(a.overall_band) };
      }
      return out;
    },
  });
}

// ---------------------------------------------------------------------------------------
// Mock exam (PRD Flow 5)

export const MOCK_ORDER: { module: Module; slug: string; minutes: number; detail: string }[] = [
  { module: "listening", slug: "listening-mock-1", minutes: 12, detail: "10 questions, plays once" },
  { module: "reading", slug: "reading-mock-1", minutes: 20, detail: "10 questions" },
  { module: "writing", slug: "writing-mock-1", minutes: 40, detail: "Task 2 essay" },
  { module: "speaking", slug: "speaking-mock-1", minutes: 14, detail: "Parts 1-3 with the AI examiner" },
];

export interface MockSession {
  id: string;
  started_at: string;
  completed_at: string | null;
  overall_band: number | null;
  bands: Partial<Record<Module, number>>;
}

export function useMock(id: string | undefined) {
  return useQuery({
    queryKey: ["mock", id],
    enabled: !!id,
    queryFn: async (): Promise<MockSession | null> => {
      const { data, error } = await supabase.from("mock_sessions").select("*").eq("id", id!).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const bands = Object.fromEntries(Object.entries(data.bands_json ?? {}).map(([k, v]) => [k, Number(v)]));
      return {
        id: data.id,
        started_at: data.started_at,
        completed_at: data.completed_at,
        overall_band: data.overall_band === null ? null : Number(data.overall_band),
        bands,
      };
    },
  });
}

/** The attempts made inside one mock (for the summary: reviews and criteria). */
export function useMockAttempts(mockId: string | undefined) {
  return useQuery({
    queryKey: ["mock", "attempts", mockId],
    enabled: !!mockId,
    queryFn: async (): Promise<MockAttempt[]> => {
      const { data, error } = await supabase
        .from("user_attempts")
        .select("id, module, created_at, criteria_scores_json")
        .eq("mock_id", mockId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((a) => ({
        id: a.id,
        module: a.module as MockAttempt["module"],
        created_at: a.created_at,
        criteria: (a.criteria_scores_json ?? null) as Record<string, number> | null,
      }));
    },
  });
}

export function useMocks() {
  const userId = useAuthStore((s) => s.session?.user.id);
  return useQuery({
    queryKey: ["mock", "list", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mock_sessions")
        .select("id, started_at, completed_at, overall_band")
        .order("started_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data.map((m) => ({ ...m, overall_band: m.overall_band === null ? null : Number(m.overall_band) }));
    },
  });
}

export function useStartMock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("start_mock");
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mock"] }),
  });
}

// ---------------------------------------------------------------------------------------
// Pro access

export function useRedeemKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => {
      const { data, error } = await supabase.rpc("redeem_access_key", { p_code: code });
      if (error) throw error;
      return data as { ok: boolean; error?: "invalid" | "used"; product?: string };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profile"] }),
  });
}

/** Drops an expired Pro back to Free when the app starts. */
export async function refreshMyPlan() {
  await supabase.rpc("refresh_my_plan");
}

/**
 * The student's own Speaking recordings for an attempt, in part order, as short-lived links
 * (PREMIUM_PLAN.md 5.2). Empty once cleanup-audio has deleted them (after 30 days).
 */
export function useSpeakingRecordings(attemptId: string | undefined, enabled = true) {
  const userId = useAuthStore((s) => s.session?.user.id);
  return useQuery({
    queryKey: ["speaking-recordings", userId, attemptId],
    enabled: !!userId && !!attemptId && enabled,
    // Links last an hour; refresh well before that.
    staleTime: 30 * 60 * 1000,
    queryFn: async (): Promise<{ path: string; url: string }[]> => {
      const { data, error } = await supabase.from("user_attempts").select("user_audio_url").eq("id", attemptId!).maybeSingle();
      if (error) throw error;
      const paths = recordingPaths(data?.user_audio_url);
      if (!paths.length) return [];
      const { data: signed, error: signErr } = await supabase.storage.from("speaking-audio").createSignedUrls(paths, 60 * 60);
      if (signErr) throw signErr;
      return paths.map((path) => ({ path, url: signed?.find((s) => s.path === path)?.signedUrl ?? "" })).filter((r) => r.url);
    },
  });
}
