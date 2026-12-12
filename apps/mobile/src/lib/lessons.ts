// The Learn layer (PREMIUM_PLAN.md Phase 3). Everything goes through RPCs in
// supabase/migrations/20261211000001_lessons.sql: the server decides what is locked and
// marks every Try answer, so answers never reach the app before the student has answered.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";

import { refreshSavedLesson, savedLesson } from "./offline";
import { isNetworkError } from "./offlineQueue";
import { fixTarget, type LessonModule, lessonAreas, type LessonSummary } from "./lessonPlan";
import { supabase } from "./supabase";

export * from "./lessonPlan";

export interface LessonBody {
  what: { text: string; example: string };
  method: string[];
  /** Only when unlocked. */
  example?: { intro: string; steps: string[]; answer: string };
  trap?: string;
}

export interface LessonItem {
  id: string;
  position: number;
  prompt: string;
  passage: string | null;
  options: string[];
}

export interface Lesson {
  slug: string;
  module: LessonModule;
  area: string;
  skill_tag: string;
  title: string;
  summary: string;
  minutes: number;
  next_drill: string | null;
  locked: boolean;
  body: LessonBody;
  items: LessonItem[];
  completed_at: string | null;
}

export interface TryResult {
  correct: boolean;
  answer: string;
  explanation: string;
  proof: string | null;
}

export function useLessons() {
  return useQuery({
    queryKey: ["lessons"],
    queryFn: async (): Promise<LessonSummary[]> => {
      const { data, error } = await supabase.rpc("list_lessons");
      if (error) throw error;
      return data as LessonSummary[];
    },
    staleTime: 60_000,
  });
}

export function useLesson(slug: string | undefined) {
  return useQuery({
    queryKey: ["lesson", slug],
    enabled: !!slug,
    // Runs with no connection too, so a saved lesson can open (lib/offline.ts).
    networkMode: "offlineFirst",
    queryFn: async (): Promise<Lesson> => {
      const { data, error } = await supabase.rpc("get_lesson", { p_slug: slug });
      if (error) {
        const saved = isNetworkError(error) ? await savedLesson(slug!) : null;
        if (saved) return saved;
        throw error;
      }
      void refreshSavedLesson(data as Lesson);
      return data as Lesson;
    },
  });
}

export async function checkLessonItem(item: string, answer: string): Promise<TryResult> {
  const { data, error } = await supabase.rpc("check_lesson_item", { p_item: item, p_answer: answer });
  if (error) throw error;
  return data as TryResult;
}

export function useCompleteLesson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (slug: string) => {
      const { data, error } = await supabase.rpc("complete_lesson", { p_slug: slug });
      if (error) throw error;
      return data as { correct: number; total: number; next_drill: string | null };
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["lessons"] });
      void qc.invalidateQueries({ queryKey: ["weaknesses"] });
    },
  });
}

/** Areas of one module, for the Learn tab. */
export function useLessonAreas(module: LessonModule) {
  const lessons = useLessons();
  return { ...lessons, areas: lessonAreas(lessons.data ?? [], module) };
}

/** Opens "Fix X": the lesson for that tag first (if open and not done), then the drill. */
export function useOpenFix() {
  const lessons = useLessons();
  return (tag: string) => {
    const target = fixTarget(lessons.data ?? [], tag);
    if (target.kind === "lesson") router.push({ pathname: "/learn/[slug]", params: { slug: target.slug } });
    else router.push({ pathname: "/drills", params: { tag } });
  };
}
