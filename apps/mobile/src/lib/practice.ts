import { useQuery } from "@tanstack/react-query";

import { useAuthStore } from "@/store/useAuthStore";

import { supabase } from "./supabase";

export type Module = "listening" | "reading" | "writing" | "speaking";
export const MODULES: Module[] = ["listening", "reading", "writing", "speaking"];

/** Number of practice sets per module in tests_bank (band check, drills and mocks excluded). */
export function useModuleCounts() {
  return useQuery({
    queryKey: ["module-counts"],
    queryFn: async (): Promise<Record<Module, number>> => {
      const results = await Promise.all(
        MODULES.map((m) => supabase.from("tests_bank").select("id", { count: "exact", head: true }).eq("module", m).eq("purpose", "practice")),
      );
      const counts = {} as Record<Module, number>;
      results.forEach((r, i) => {
        if (r.error) throw r.error;
        counts[MODULES[i]] = r.count ?? 0;
      });
      return counts;
    },
  });
}

export interface AttemptSummary {
  id: string;
  module: Module;
  overall_band: number;
  created_at: string;
  /** drill attempts never count towards bands (lib/bands.ts). */
  context: "practice" | "diagnostic" | "mock" | "drill" | "rewrite";
  time_spent_seconds?: number;
}

export function useRecentAttempts(limit = 20) {
  const userId = useAuthStore((s) => s.session?.user.id);
  return useQuery({
    queryKey: ["attempts", userId, limit],
    enabled: !!userId,
    queryFn: async (): Promise<AttemptSummary[]> => {
      const { data, error } = await supabase
        .from("user_attempts")
        .select("id, module, overall_band, created_at, context, time_spent_seconds")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data.map((a) => ({ ...a, overall_band: Number(a.overall_band) })) as AttemptSummary[];
    },
  });
}

export interface Weakness {
  skill_tag: string;
  module: Module;
  accuracy_percent: number;
  total_attempts: number;
}

/** Weakest skills first (PRD 5.3). */
export function useWeaknesses(limit = 3) {
  const userId = useAuthStore((s) => s.session?.user.id);
  return useQuery({
    queryKey: ["weaknesses", userId, limit],
    enabled: !!userId,
    queryFn: async (): Promise<Weakness[]> => {
      const { data, error } = await supabase
        .from("weakness_tracker")
        .select("skill_tag, module, accuracy_percent, total_attempts")
        .order("accuracy_percent", { ascending: true })
        .limit(limit);
      if (error) throw error;
      return data.map((w) => ({ ...w, accuracy_percent: Number(w.accuracy_percent) })) as Weakness[];
    },
  });
}

export { tagLabel } from "./tags";
