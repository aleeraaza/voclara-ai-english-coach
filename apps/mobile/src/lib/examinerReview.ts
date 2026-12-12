// Examiner Review (PREMIUM_PLAN.md 5.8): a human marker marks one Writing or Speaking attempt
// within 48 hours, paid with a review credit. Students read their own review row; markers
// (accounts in public.examiners) work only through the examiner_* RPCs, which never show
// who wrote the answer or the AI's marks. Every write happens on the server.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "./supabase";
import type { ChartData } from "./tests";

export type ReviewModule = "writing" | "speaking";
export type ReviewStatus = "waiting" | "marking" | "returned" | "cancelled";

export const REVIEW_CRITERIA = {
  writing: ["task_response", "coherence_cohesion", "lexical_resource", "grammar_accuracy"],
  speaking: ["fluency_coherence", "lexical_resource", "grammar_accuracy", "pronunciation"],
} as const;
export type ReviewCriterion = (typeof REVIEW_CRITERIA)[ReviewModule][number];

export interface ReviewNote {
  quote: string;
  note: string;
  criterion: ReviewCriterion;
}

export interface ExaminerReview {
  id: string;
  attempt_id: string;
  module: ReviewModule;
  status: ReviewStatus;
  requested_at: string;
  due_at: string;
  returned_at: string | null;
  criteria_json: Partial<Record<ReviewCriterion, number>> | null;
  overall_band: number | null;
  comments_json: { summary: string; notes: ReviewNote[] } | null;
}

export type RequestError = "no_credit" | "already" | "too_old" | "not_found" | "account_required";

/** The student's latest (not cancelled) review of an attempt, if any. */
export function useExaminerReview(attemptId: string | undefined) {
  return useQuery({
    queryKey: ["examiner-review", attemptId],
    enabled: !!attemptId,
    queryFn: async (): Promise<ExaminerReview | null> => {
      const { data, error } = await supabase
        .from("examiner_reviews")
        .select("id, attempt_id, module, status, requested_at, due_at, returned_at, criteria_json, overall_band, comments_json")
        .eq("attempt_id", attemptId!)
        .neq("status", "cancelled")
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return { ...data, overall_band: data.overall_band == null ? null : Number(data.overall_band) } as ExaminerReview;
    },
  });
}

function useRefresh(attemptId: string) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["examiner-review", attemptId] });
    void qc.invalidateQueries({ queryKey: ["profile"] });
  };
}

export function useRequestReview(attemptId: string) {
  const refresh = useRefresh(attemptId);
  return useMutation({
    mutationFn: async (): Promise<{ ok: true } | { ok: false; error: RequestError }> => {
      const { data, error } = await supabase.rpc("request_examiner_review", { p_attempt: attemptId });
      if (error) throw error;
      return data as { ok: true } | { ok: false; error: RequestError };
    },
    onSuccess: refresh,
  });
}

export function useCancelReview(attemptId: string) {
  const refresh = useRefresh(attemptId);
  return useMutation({
    mutationFn: async (reviewId: string): Promise<boolean> => {
      const { data, error } = await supabase.rpc("cancel_examiner_review", { p_review: reviewId });
      if (error) throw error;
      return data as boolean;
    },
    onSuccess: refresh,
  });
}

// Marker side.

export function useIsExaminer(enabled = true) {
  return useQuery({
    queryKey: ["is-examiner"],
    enabled,
    staleTime: 10 * 60 * 1000,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase.rpc("is_examiner");
      if (error) throw error;
      return data === true;
    },
  });
}

export interface QueueItem {
  id: string;
  module: ReviewModule;
  status: ReviewStatus;
  requested_at: string;
  due_at: string;
  mine: boolean;
  title: string | null;
}

export function useExaminerQueue() {
  return useQuery({
    queryKey: ["examiner-queue"],
    refetchInterval: 60 * 1000,
    queryFn: async (): Promise<QueueItem[]> => {
      const { data, error } = await supabase.rpc("examiner_queue");
      if (error) throw error;
      return (data ?? []) as QueueItem[];
    },
  });
}

export interface MarkingTask {
  id: string;
  module: ReviewModule;
  due_at: string;
  title: string | null;
  test_type: string | null;
  prompt: string | null;
  extra: {
    chart?: ChartData;
    part1?: string[] | null;
    cue?: { topic: string; bullets: string[]; explain: string } | null;
    part3?: string[] | null;
  };
  answer: string | null;
  parts: { part: number; questions: string[]; transcript: string; duration_seconds: number }[] | null;
  /** Storage paths of the recordings (speaking-audio). */
  audio: string[] | null;
}

/** Claims the review (or keeps the claim) and loads what the marker needs, with signed audio links. */
export function useMarkingTask(reviewId: string | undefined) {
  return useQuery({
    queryKey: ["examiner-task", reviewId],
    enabled: !!reviewId,
    staleTime: 30 * 60 * 1000,
    queryFn: async (): Promise<{ task: MarkingTask; urls: string[] } | null> => {
      const claim = await supabase.rpc("examiner_claim", { p_review: reviewId });
      if (claim.error) throw claim.error;
      if (claim.data !== true) return null;
      const { data, error } = await supabase.rpc("examiner_get", { p_review: reviewId });
      if (error) throw error;
      if (!data) return null;
      const task = data as MarkingTask;
      let urls: string[] = [];
      if (task.audio?.length) {
        const signed = await supabase.storage.from("speaking-audio").createSignedUrls(task.audio, 60 * 60);
        urls = (signed.data ?? []).map((s) => s.signedUrl ?? "");
      }
      return { task, urls };
    },
  });
}

export type ReturnError = "bad_score" | "bad_summary" | "bad_notes" | "bad_note" | "not_yours";

export function useReturnReview(reviewId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      criteria: Record<string, number>;
      summary: string;
      notes: ReviewNote[];
    }): Promise<{ ok: true; overall_band: number } | { ok: false; error: ReturnError; quote?: string }> => {
      const { data, error } = await supabase.rpc("examiner_return", {
        p_review: reviewId,
        p_criteria: input.criteria,
        p_comments: { summary: input.summary, notes: input.notes },
      });
      if (error) throw error;
      return data as { ok: true; overall_band: number } | { ok: false; error: ReturnError; quote?: string };
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["examiner-queue"] }),
  });
}

/** Whether a quote appears in the answer (the server checks the same, case-insensitively). */
export function quoteFound(quote: string, text: string): boolean {
  const q = quote.trim().toLowerCase();
  return q.length > 0 && text.toLowerCase().includes(q);
}

/** The half bands a marker can choose, 9 down to 1. */
export const HALF_BANDS = Array.from({ length: 17 }, (_, i) => 9 - i * 0.5);
