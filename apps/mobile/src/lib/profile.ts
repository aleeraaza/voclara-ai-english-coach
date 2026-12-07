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
  /** Lower end of the quick level check estimate (written by finish_placement). */
  placement_band: number | null;
  /** Bands per skill from the quick check (server-written; a skill is missing if skipped). */
  placement_skills: Partial<Record<"listening" | "reading" | "writing" | "speaking", number>>;
  /** Streak freezes held (0-2): each covers one missed day. Earned every 7th streak day. */
  streak_freezes: number;
  last_freeze_used_on: string | null;
  /** Days a week the student aims to practise (3-7). */
  weekly_goal_days: number;
  /** The student's code for inviting friends. */
  referral_code: string;
  referred_by: string | null;
}

/** Columns the app is allowed to change (see the users column grants in the migration). */
export type ProfileUpdate = Partial<
  Pick<
    Profile,
    | "full_name"
    | "test_type"
    | "target_band"
    | "exam_date"
    | "daily_minutes"
    | "explanation_lang"
    | "onboarded_at"
    | "weekly_goal_days"
  >
>;

const COLUMNS =
  "id, full_name, test_type, target_band, exam_date, daily_minutes, explanation_lang, onboarded_at, plan_status, speaking_credits, writing_credits, streak_count, longest_streak, last_streak_date, diagnostic_completed_at, pro_until, placement_band, placement_skills, streak_freezes, last_freeze_used_on, weekly_goal_days, referral_code, referred_by";

export function useProfile() {
  const userId = useAuthStore((s) => s.session?.user.id);
  return useQuery({
    queryKey: ["profile", userId],
    enabled: !!userId,
    queryFn: async (): Promise<Profile> => {
      const { data, error } = await supabase.from("users").select(COLUMNS).eq("id", userId!).single();
      if (error) throw error;
      return {
        ...data,
        target_band: Number(data.target_band),
        placement_band: data.placement_band == null ? null : Number(data.placement_band),
      } as Profile;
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
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["profile", userId] });
      void queryClient.invalidateQueries({ queryKey: ["week-activity", userId] });
    },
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

export interface WeekActivity {
  /** Days practised this week (Monday first, in the student's time zone). */
  days: number;
  goal: number;
}

/** This week's practice days against the weekly goal (server-side, time-zone aware). */
export function useWeekActivity() {
  const userId = useAuthStore((s) => s.session?.user.id);
  return useQuery({
    queryKey: ["week-activity", userId],
    enabled: !!userId,
    queryFn: async (): Promise<WeekActivity> => {
      const { data, error } = await supabase.rpc("week_activity");
      if (error) throw error;
      return { days: data.days, goal: data.goal };
    },
  });
}

/** True when a streak freeze was used today or yesterday, so Home can say it saved the streak. */
export function freezeJustUsed(lastUsed: string | null, today = new Date()): boolean {
  return lastUsed != null && (lastUsed === isoDateFromToday(0, today) || lastUsed === isoDateFromToday(-1, today));
}

export type FocusSkill = "listening" | "reading" | "writing" | "speaking";

/**
 * Saves "What worries you most?" from onboarding. A separate best-effort write, so an older
 * database without the column (migration not pushed yet) can't block finishing onboarding.
 */
export async function saveFocusSkills(userId: string, skills: FocusSkill[]): Promise<void> {
  const { error } = await supabase.from("users").update({ focus_skills: skills }).eq("id", userId);
  if (error && __DEV__) console.warn("focus_skills not saved:", error.message);
}
