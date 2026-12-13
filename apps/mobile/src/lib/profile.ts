import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthStore } from "@/store/useAuthStore";

import type { Purpose, SkillConfidence, SkillScores } from "./goals";
import { supabase } from "./supabase";

export type TestType = "academic" | "general";
export type DailyMinutes = 20 | 45 | 60;

export interface Profile {
  id: string;
  full_name: string | null;
  test_type: TestType;
  target_band: number;
  exam_date: string | null;
  daily_minutes: DailyMinutes;
  onboarded_at: string | null;
  plan_status: "free" | "pro";
  speaking_credits: number;
  writing_credits: number;
  review_credits: number;
  streak_count: number;
  longest_streak: number;
  last_streak_date: string | null;
  diagnostic_completed_at: string | null;
  pro_until: string | null;
  /** Why they're taking IELTS (onboarding). Changes copy only, never marking. */
  purpose: Purpose | null;
  /** Last official IELTS scores, self-reported. Never counted as a band (lib/bands.ts). */
  prev_scores: SkillScores | null;
  /** The band they need in every skill, if their university or visa sets one. */
  skill_minimum: number | null;
  /** How each skill feels (onboarding), used to order the plan until bands are measured. */
  skill_confidence: SkillConfidence;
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
    | "onboarded_at"
    | "weekly_goal_days"
    | "purpose"
    | "prev_scores"
    | "skill_minimum"
    | "skill_confidence"
  >
>;

const COLUMNS =
  "id, full_name, test_type, target_band, exam_date, daily_minutes, onboarded_at, plan_status, speaking_credits, writing_credits, review_credits, streak_count, longest_streak, last_streak_date, diagnostic_completed_at, pro_until, purpose, prev_scores, skill_minimum, skill_confidence, streak_freezes, last_freeze_used_on, weekly_goal_days, referral_code, referred_by";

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
        skill_minimum: data.skill_minimum == null ? null : Number(data.skill_minimum),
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

/**
 * Where the streak stands today, by the same rule the server uses when the next practice
 * is recorded: missed days up to the freezes held are covered, more than that ends it.
 * - none: no streak yet; today: practised today; atRisk: alive, practise today to keep it;
 * - lost: it ended (the stored streak_count is stale until the next practice resets it).
 */
export type StreakState = "none" | "today" | "atRisk" | "lost";

export function streakState(
  p: Pick<Profile, "streak_count" | "last_streak_date" | "streak_freezes">,
  today = new Date(),
): StreakState {
  if (!p.last_streak_date || p.streak_count <= 0) return "none";
  const todayIso = isoDateFromToday(0, today);
  if (p.last_streak_date === todayIso) return "today";
  // Both are YYYY-MM-DD, so the difference is a whole number of days.
  const gap = Math.round((Date.parse(todayIso) - Date.parse(p.last_streak_date)) / 86_400_000);
  const missed = gap - 1;
  return missed <= p.streak_freezes ? "atRisk" : "lost";
}

/** True when a streak freeze was used today or yesterday, so Home can say it saved the streak. */
export function freezeJustUsed(lastUsed: string | null, today = new Date()): boolean {
  return lastUsed != null && (lastUsed === isoDateFromToday(0, today) || lastUsed === isoDateFromToday(-1, today));
}
