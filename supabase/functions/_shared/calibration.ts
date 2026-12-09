// Grader calibration maths (PREMIUM_PLAN.md 2.4). Compares the grader's criteria scores
// with a former examiner's marks on the same answers. Pure, so it is unit-tested; the
// runner lives in supabase/tests/calibration/run.ts.
import { calculateOfficialBand } from "./band.ts";

/** The target: within half a band of the examiner in at least 80% of cases. */
export const WITHIN = 0.5;
export const TARGET_RATE = 0.8;

export interface CalibrationPair {
  id: string;
  examiner: Record<string, number>;
  grader: Record<string, number>;
}

export interface CriterionStats {
  /** Mean absolute error in bands. */
  mae: number;
  /** Mean signed error: above 0 means the grader marks higher than the examiner. */
  bias: number;
  /** Share of answers within WITHIN of the examiner (0 to 1). */
  within: number;
}

export interface CalibrationReport {
  samples: number;
  criteria: Record<string, CriterionStats>;
  /** The overall band, computed from the criteria the same way the app does. */
  overall: CriterionStats;
  meetsTarget: boolean;
}

function stats(diffs: number[]): CriterionStats {
  const n = Math.max(1, diffs.length);
  return {
    mae: diffs.reduce((s, d) => s + Math.abs(d), 0) / n,
    bias: diffs.reduce((s, d) => s + d, 0) / n,
    within: diffs.filter((d) => Math.abs(d) <= WITHIN + 1e-9).length / n,
  };
}

export function calibrationReport(criteria: readonly string[], pairs: CalibrationPair[]): CalibrationReport {
  const per = Object.fromEntries(criteria.map((c) => [c, stats(pairs.map((p) => p.grader[c] - p.examiner[c]))]));
  const overall = stats(
    pairs.map(
      (p) => calculateOfficialBand(criteria.map((c) => p.grader[c])) - calculateOfficialBand(criteria.map((c) => p.examiner[c])),
    ),
  );
  return {
    samples: pairs.length,
    criteria: per,
    overall,
    meetsTarget: pairs.length > 0 && overall.within >= TARGET_RATE,
  };
}

/** A short plain-text table for the terminal and the store listing notes. */
export function formatReport(kind: string, r: CalibrationReport): string {
  if (r.samples === 0) return `${kind}: no samples yet. Add examiner-marked answers to supabase/tests/calibration/samples.`;
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const row = (name: string, s: CriterionStats) =>
    `${name.padEnd(22)} MAE ${s.mae.toFixed(2)}  bias ${s.bias >= 0 ? "+" : ""}${s.bias.toFixed(2)}  within ±${WITHIN}: ${pct(s.within)}`;
  return [
    `${kind}: ${r.samples} samples`,
    ...Object.entries(r.criteria).map(([c, s]) => row(c, s)),
    row("overall band", r.overall),
    r.meetsTarget ? `PASS: overall within ±${WITHIN} in ${pct(r.overall.within)} (target ${pct(TARGET_RATE)})` : `NOT YET: target is ${pct(TARGET_RATE)} within ±${WITHIN}`,
  ].join("\n");
}
