// The guided daily session: vocabulary review and step swaps go through RPCs in
// supabase/migrations/20261212000001_vocab_srs.sql (spacing, caps and ticks are server-side).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";

import { supabase } from "./supabase";
import type { SessionStep, SessionTask } from "./sessionPlan";
import { useAuthStore } from "@/store/useAuthStore";

export * from "./sessionPlan";

export interface VocabCard {
  id: string;
  front: string;
  part_of_speech: string | null;
  meaning: string;
  example: string | null;
  note: string | null;
  source: "bank" | "writing" | "speaking";
  created_at: string;
  reps: number;
}

export interface VocabReview {
  cards: VocabCard[];
  due_total: number;
  reviewed_today: number;
  card_count: number;
  /** null on Pro. */
  card_limit: number | null;
}

export function useVocabReview(enabled = true) {
  const userId = useAuthStore((s) => s.session?.user.id);
  return useQuery({
    queryKey: ["vocabReview", userId],
    enabled: !!userId && enabled,
    queryFn: async (): Promise<VocabReview> => {
      const { data, error } = await supabase.rpc("get_vocab_review");
      if (error) throw error;
      return data as VocabReview;
    },
  });
}

export async function reviewCard(card: string, knew: boolean): Promise<{ due_on: string; interval_days: number }> {
  const { data, error } = await supabase.rpc("review_vocab_card", { p_card: card, p_knew: knew });
  if (error) throw error;
  return data as { due_on: string; interval_days: number };
}

export function useFinishReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("finish_vocab_review");
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["roadmap"] });
      void qc.invalidateQueries({ queryKey: ["vocabReview"] });
    },
  });
}

export function useSwapStep() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (slot: number) => {
      const { error } = await supabase.rpc("swap_roadmap_task", { p_slot: slot });
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["roadmap"] }),
  });
}

/** Opens one roadmap task (a drill or today's Writing/Speaking practice). */
export function openTask(t: SessionTask) {
  router.push({
    pathname: "/test/[id]",
    params: {
      id: t.test_id,
      context: t.kind === "active" ? "practice" : "drill",
      // The daily speaking task is one cue card (about 10 minutes).
      ...(t.module === "speaking" ? { parts: "2" } : {}),
    },
  });
}

/** Opens one session step: the lesson first (then its drill), the review, or the task. */
export function openStep(step: SessionStep) {
  if (step.kind === "lesson" && step.lesson) {
    router.push({ pathname: "/learn/[slug]", params: { slug: step.lesson.slug, drill: step.task.test_id } });
  } else if (step.kind === "review") {
    router.push("/vocab");
  } else {
    openTask(step.task);
  }
}
