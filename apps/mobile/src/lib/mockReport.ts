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
  test_id?: string;
  band?: number | null;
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

export type MockStepKey =
  | "listening"
  | "listening_p1"
  | "listening_p2"
  | "listening_p3"
  | "listening_p4"
  | "reading"
  | "reading_p1"
  | "reading_p2"
  | "reading_p3"
  | "writing_task1"
  | "writing_task2"
  | "speaking";

export interface MockStep {
  key: MockStepKey;
  module: MockModule;
  slug: string;
  minutes: number;
}

/** Every slug a mock may use (for loading the tests). */
export const MOCK_SLUGS = [
  "listening-mock-1",
  "listening-mock-1-p2",
  "listening-mock-1-p3",
  "listening-mock-1-p4",
  "reading-mock-1",
  "reading-mock-1-p2",
  "reading-mock-1-p3",
  "writing-mock-1-task1-academic",
  "writing-mock-1-task1-general",
  "writing-mock-1",
  "speaking-mock-1",
];

/** The newest mock format (mock_sessions.format): what a new mock contains. */
export const MOCK_FORMAT = 4;

/**
 * The steps in exam order. Format 4: Listening is four parts (marked together out of 40).
 * Format 3: Reading is three passages (marked together out of 40).
 * Format 2 and up: Writing Task 1 (a chart for Academic, a letter for General Training) and
 * Task 2. Format 1 (older mocks): one passage and Task 2 only.
 */
export function mockSteps(testType: string | null | undefined, format = MOCK_FORMAT): MockStep[] {
  const steps: MockStep[] =
    format >= 4
      ? [
          { key: "listening_p1", module: "listening", slug: "listening-mock-1", minutes: 12 },
          { key: "listening_p2", module: "listening", slug: "listening-mock-1-p2", minutes: 8 },
          { key: "listening_p3", module: "listening", slug: "listening-mock-1-p3", minutes: 8 },
          { key: "listening_p4", module: "listening", slug: "listening-mock-1-p4", minutes: 8 },
        ]
      : [{ key: "listening", module: "listening", slug: "listening-mock-1", minutes: 12 }];
  if (format >= 3) {
    steps.push(
      { key: "reading_p1", module: "reading", slug: "reading-mock-1", minutes: 20 },
      { key: "reading_p2", module: "reading", slug: "reading-mock-1-p2", minutes: 20 },
      { key: "reading_p3", module: "reading", slug: "reading-mock-1-p3", minutes: 20 },
    );
  } else {
    steps.push({ key: "reading", module: "reading", slug: "reading-mock-1", minutes: 20 });
  }
  if (format >= 2) {
    const kind = testType === "general" ? "general" : "academic";
    steps.push(
      { key: "writing_task1", module: "writing", slug: `writing-mock-1-task1-${kind}`, minutes: 20 },
      { key: "writing_task2", module: "writing", slug: "writing-mock-1", minutes: 40 },
    );
  } else {
    steps.push({ key: "writing_task2", module: "writing", slug: "writing-mock-1", minutes: 40 });
  }
  steps.push({ key: "speaking", module: "speaking", slug: "speaking-mock-1", minutes: 14 });
  return steps;
}

/** The latest attempt in this mock for a step (by its test id), if it has been done. */
export function stepAttempt(step: MockStep, testIds: Record<string, string | undefined>, attempts: MockAttempt[]): MockAttempt | undefined {
  const id = testIds[step.slug];
  if (!id) return undefined;
  return attempts.filter((a) => a.test_id === id).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
}
