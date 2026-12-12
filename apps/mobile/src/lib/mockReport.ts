// The mock exam summary (PREMIUM_PLAN.md 5.7): each skill's band against the target, the
// biggest gap, and for Writing and Speaking their weakest criterion. Pure, so it is tested
// without Supabase. Bands come from the server (mock_sessions.bands_json); nothing is
// recomputed here.

export type MockModule = "listening" | "reading" | "writing" | "speaking";
export const MOCK_MODULES: MockModule[] = ["listening", "reading", "writing", "speaking"];

export interface MockAttempt {
  id: string;
  module: MockModule;
  created_at: string;
  criteria?: Record<string, number> | null;
}

export interface SkillResult {
  module: MockModule;
  band: number;
  /** band − target, when there is a target. */
  gap: number | null;
  /** The latest attempt for this skill in the mock (its review). */
  attemptId: string | null;
  /** Writing/Speaking: the lowest-scoring criterion. */
  weakest: { key: string; score: number } | null;
}

export interface MockReport {
  skills: SkillResult[];
  /** The skill furthest below the target (or the lowest band with no target); null if none is below. */
  focus: SkillResult | null;
  /** All skills are at or above the target. */
  onTarget: boolean;
}

function weakestOf(criteria?: Record<string, number> | null): SkillResult["weakest"] {
  const entries = Object.entries(criteria ?? {})
    .map(([key, v]) => [key, Number(v)] as const)
    .filter(([, v]) => Number.isFinite(v) && v > 0);
  if (!entries.length) return null;
  const [key, score] = entries.reduce((a, b) => (b[1] < a[1] ? b : a));
  return { key, score };
}

export function mockReport(
  bands: Partial<Record<MockModule, number>>,
  attempts: MockAttempt[],
  target: number | null,
): MockReport {
  const latest = (m: MockModule) =>
    attempts.filter((a) => a.module === m).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const skills = MOCK_MODULES.filter((m) => bands[m] !== undefined).map((m): SkillResult => {
    const band = bands[m]!;
    const a = latest(m);
    return {
      module: m,
      band,
      gap: target ? Math.round((band - target) * 10) / 10 : null,
      attemptId: a?.id ?? null,
      weakest: m === "writing" || m === "speaking" ? weakestOf(a?.criteria) : null,
    };
  });
  // The lowest band wins; ties go to the earlier skill in exam order.
  const lowest = skills.reduce<SkillResult | null>((a, s) => (!a || s.band < a.band ? s : a), null);
  const onTarget = !!target && skills.length > 0 && skills.every((s) => (s.gap ?? 0) >= 0);
  return { skills, focus: onTarget ? null : lowest, onTarget };
}

// ---- The steps of a mock ----

export type MockStepKey = "listening" | "reading" | "writing_task1" | "writing_task2" | "speaking";

export interface MockStep {
  key: MockStepKey;
  module: MockModule;
  slug: string;
  minutes: number;
  /** The key in mock_sessions.bands_json that appears once this step is done. */
  doneKey: string;
}

/** Every slug a mock may use (for loading the tests). */
export const MOCK_SLUGS = [
  "listening-mock-1",
  "reading-mock-1",
  "writing-mock-1-task1-academic",
  "writing-mock-1-task1-general",
  "writing-mock-1",
  "speaking-mock-1",
];

/**
 * The steps in exam order. Format 2 mocks have Writing Task 1 (a chart for Academic, a
 * letter for General Training) and Task 2; format 1 mocks (older) have Task 2 only.
 */
export function mockSteps(testType: string | null | undefined, format = 2): MockStep[] {
  const steps: MockStep[] = [
    { key: "listening", module: "listening", slug: "listening-mock-1", minutes: 12, doneKey: "listening" },
    { key: "reading", module: "reading", slug: "reading-mock-1", minutes: 20, doneKey: "reading" },
  ];
  if (format >= 2) {
    const kind = testType === "general" ? "general" : "academic";
    steps.push(
      { key: "writing_task1", module: "writing", slug: `writing-mock-1-task1-${kind}`, minutes: 20, doneKey: "writing_task1" },
      { key: "writing_task2", module: "writing", slug: "writing-mock-1", minutes: 40, doneKey: "writing_task2" },
    );
  } else {
    steps.push({ key: "writing_task2", module: "writing", slug: "writing-mock-1", minutes: 40, doneKey: "writing" });
  }
  steps.push({ key: "speaking", module: "speaking", slug: "speaking-mock-1", minutes: 14, doneKey: "speaking" });
  return steps;
}
