// Model answers (PREMIUM_PLAN.md 4.3): one strong answer for each Writing prompt and Speaking
// set, with notes that quote it. Free to read; get_model_answer sends it only on request, so
// it never travels with the prompt.
import { useQuery } from "@tanstack/react-query";

import { supabase } from "./supabase";
import type { ChartData } from "./tests";

export type WritingCriterion = "task" | "coherence" | "vocabulary" | "grammar";
export type SpeakingCriterion = "fluency" | "vocabulary" | "grammar";

export interface ModelNote {
  quote: string;
  note: string;
  criterion: WritingCriterion | SpeakingCriterion;
}

export interface ModelAnswer {
  test_id: string;
  module: "writing" | "speaking";
  title: string;
  prompt: string | null;
  extra: {
    chart?: ChartData;
    part1?: string[];
    cue?: { topic: string; bullets: string[]; explain: string };
    part3?: string[];
  };
  body: { answer?: string; words?: number; part1?: string[]; part2?: string; part3?: string[]; notes: ModelNote[] };
}

export function useModelAnswer(testId: string | undefined) {
  return useQuery({
    queryKey: ["model-answer", testId],
    enabled: !!testId,
    staleTime: Infinity,
    queryFn: async (): Promise<ModelAnswer | null> => {
      const { data, error } = await supabase.rpc("get_model_answer", { p_test_id: testId });
      if (error) throw error;
      return (data as ModelAnswer | null) ?? null;
    },
  });
}

/** The ids of tests that have a model answer (for the buttons on the set lists). */
export function useModelAnswerIds() {
  return useQuery({
    queryKey: ["model-answer-ids"],
    staleTime: 60 * 60 * 1000,
    queryFn: async (): Promise<Set<string>> => {
      const { data, error } = await supabase.rpc("list_model_answers");
      if (error) throw error;
      return new Set((data as string[] | null) ?? []);
    },
  });
}
