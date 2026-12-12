// Writing rewrite loop (PREMIUM_PLAN.md 5.1): the rules for sending a marked essay again.
// Pro only (writing marking is unlimited on Pro, so a rewrite costs no credit), the essay
// must be the student's own, on the same task, and actually changed.
import { HttpError } from "./http.ts";

/** Rewrites allowed per essay (each one is a model call). */
export const MAX_REWRITES = 5;

export interface RewriteSource {
  id: string;
  user_id: string;
  test_id: string | null;
  module: string;
  rewrite_of: string | null;
  user_input_text: string | null;
}

/**
 * Checks the attempt being rewritten and returns the first essay of its chain (every
 * rewrite points at that one). Throws an HttpError the app can show.
 */
export function rewriteRoot(source: RewriteSource | null, userId: string, testId: string): string {
  if (!source || source.user_id !== userId) throw new HttpError(404, "not_found", "That essay was not found.");
  if (source.module !== "writing" || source.test_id !== testId) {
    throw new HttpError(400, "bad_request", "A rewrite must be for the same writing task.");
  }
  return source.rewrite_of ?? source.id;
}

/** Same text apart from spacing and case. */
export function sameEssay(a: string, b: string): boolean {
  const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  return norm(a) === norm(b);
}

export function checkRewrite(opts: { isPro: boolean; rewritesSoFar: number; essay: string; previous: string }) {
  if (!opts.isPro) throw new HttpError(402, "pro_required", "Rewriting a marked essay is part of Pro.");
  if (opts.rewritesSoFar >= MAX_REWRITES) {
    throw new HttpError(429, "rewrite_limit", `You can rewrite an essay ${MAX_REWRITES} times. Try a new task next.`);
  }
  if (sameEssay(opts.essay, opts.previous)) {
    throw new HttpError(400, "no_changes", "Change your essay before sending it again.");
  }
}
