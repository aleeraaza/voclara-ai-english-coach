// The study plan's weeks from the server (get_study_plan()). The same weeks drive the daily
// tasks, so the plan screen and Today never disagree. Progress is counted in lib/studyPlan.ts.
import { useQuery } from "@tanstack/react-query";

import { useAuthStore } from "@/store/useAuthStore";

import type { PlanLayout } from "./studyPlan";
import { supabase } from "./supabase";

/** null when there is no plan: no exam date, or the date has passed. */
export function useStudyPlan(examDate: string | null | undefined) {
  const userId = useAuthStore((s) => s.session?.user.id);
  return useQuery({
    // The exam date is in the key so a new date fetches the replanned weeks.
    queryKey: ["studyPlan", userId, examDate],
    enabled: !!userId && examDate !== undefined,
    queryFn: async (): Promise<PlanLayout | null> => {
      const { data, error } = await supabase.rpc("get_study_plan");
      if (error) throw error;
      return (data as PlanLayout | null) ?? null;
    },
  });
}
