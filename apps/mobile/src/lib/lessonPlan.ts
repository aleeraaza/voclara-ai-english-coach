// Pure helpers for the Learn layer (no Supabase import, so Jest can test them).

export type LessonModule = "listening" | "reading" | "writing" | "speaking" | "vocab";

export const LESSON_MODULES: LessonModule[] = ["listening", "reading", "writing", "speaking", "vocab"];

export interface LessonSummary {
  slug: string;
  module: LessonModule;
  area: string;
  skill_tag: string;
  title: string;
  summary: string;
  minutes: number;
  is_free: boolean;
  locked: boolean;
  next_drill: string | null;
  completed_at: string | null;
  try_score: number | null;
  try_total: number;
}

export interface LessonArea {
  module: LessonModule;
  area: string;
  lessons: LessonSummary[];
  done: number;
}

/** Areas of one module in syllabus order (the server sends lessons ordered). */
export function lessonAreas(all: LessonSummary[], module: LessonModule): LessonArea[] {
  const areas: LessonArea[] = [];
  for (const l of all) {
    if (l.module !== module) continue;
    let a = areas.find((x) => x.area === l.area);
    if (!a) {
      a = { module, area: l.area, lessons: [], done: 0 };
      areas.push(a);
    }
    a.lessons.push(l);
    if (l.completed_at) a.done += 1;
  }
  return areas;
}

/**
 * The lesson to continue: the first unfinished open lesson, preferring the student's weak
 * tags (weakest first), then syllabus order.
 */
export function nextLesson(all: LessonSummary[], module: LessonModule | null, weakTags: string[] = []): LessonSummary | null {
  const open = all.filter((l) => !l.completed_at && !l.locked && (!module || l.module === module));
  for (const tag of weakTags) {
    const hit = open.find((l) => l.skill_tag === tag);
    if (hit) return hit;
  }
  return open[0] ?? null;
}

/**
 * "Fix X": the lesson for X first if it isn't done yet, otherwise straight to the drill.
 * A lesson locked on the free plan is skipped, so the button never ends at a paywall.
 */
export function fixTarget(all: LessonSummary[], tag: string): { kind: "lesson"; slug: string } | { kind: "drill" } {
  const lesson = all.find((l) => l.skill_tag === tag);
  return lesson && !lesson.completed_at && !lesson.locked ? { kind: "lesson", slug: lesson.slug } : { kind: "drill" };
}
