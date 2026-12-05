import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthStore } from "@/store/useAuthStore";

import { supabase } from "./supabase";

export type TestType = "academic" | "general";
export type ExplanationLang = "en" | "ur_hi";
export type DailyMinutes = 20 | 45 | 60;

export interface Profile {
  id: string;
  full_name: string | null;
  test_type: TestType;
  target_band: number;
  exam_date: string | null;
  daily_minutes: DailyMinutes;
  explanation_lang: ExplanationLang;
  onboarded_at: string | null;
  plan_status: "free" | "pro";
  speaking_credits: number;
  writing_credits: number;
  streak_count: number;
  longest_streak: number;
  last_streak_date: string | null;
  diagnostic_completed_at: string | null;
  pro_until: string | null;
}

/** Columns the app is allowed to change (see the users column grants in the migration). */
export type ProfileUpdate = Partial<
  Pick<
    Profile,
    "full_name" | "test_type" | "target_band" | "exam_date" | "daily_minutes" | "explanation_lang" | "onboarded_at"
  >
>;

const COLUMNS =
  "id, full_name, test_type, target_band, exam_date, daily_minutes, explanation_lang, onboarded_at, plan_status, speaking_credits, writing_credits, streak_count, longest_streak, last_streak_date, diagnostic_completed_at, pro_until";

export function useProfile() {
  const userId = useAuthStore((s) => s.session?.user.id);
  return useQuery({
    queryKey: ["profile", userId],
    enabled: !!userId,
    queryFn: async (): Promise<Profile> => {
      const { data, error } = await supabase.from("users").select(COLUMNS).eq("id", userId!).single();
      if (error) throw error;
      return { ...data, target_band: Number(data.target_band) } as Profile;
    },
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.session?.user.id);
  return useMutation({
    mutationFn: async (patch: ProfileUpdate) => {
      if (!userId) throw new Error("Not signed in");
      const { error } = await supabase.from("users").update(patch).eq("id", userId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["profile", userId] }),
  });
}

/** Whole days from today until the exam date, or null if no date is set. */
export function daysUntil(dateIso: string | null, today = new Date()): number | null {
  if (!dateIso) return null;
  const [y, m, d] = dateIso.split("-").map(Number);
  const exam = Date.UTC(y, m - 1, d);
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(0, Math.round((exam - now) / 86_400_000));
}

/** YYYY-MM-DD for a date `days` from today (local time). */
export function isoDateFromToday(days: number, today = new Date()): string {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
