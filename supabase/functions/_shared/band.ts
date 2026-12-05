// Band maths lives here, never in the model (PRD 5.1 and 10.3).

/** Clamp a model score to 1.0-9.0 and snap it to the nearest half band. */
export function snapToHalfBand(score: number): number {
  if (!Number.isFinite(score)) return 1;
  const clamped = Math.min(9, Math.max(1, score));
  return Math.round(clamped * 2) / 2;
}

/**
 * Overall band from equally weighted criteria (PRD 10.3): the mean rounds to the
 * nearest half band, with .25 rounding up to .5 and .75 rounding up to the next band.
 */
export function calculateOfficialBand(scores: number[]): number {
  if (scores.length === 0) throw new Error("no scores");
  const avg = scores.reduce((sum, s) => sum + s, 0) / scores.length;
  const whole = Math.floor(avg);
  const decimal = avg - whole;
  if (decimal < 0.25) return whole;
  if (decimal < 0.75) return whole + 0.5;
  return whole + 1;
}

/** Word count the same way an examiner would: whitespace-separated tokens. */
export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
}
