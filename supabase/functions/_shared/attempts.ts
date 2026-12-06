// Shared rules for graded attempts: where it was taken (practice, band check, mock, drill)
// and who pays an AI credit for it.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

import { HttpError } from "./http.ts";

export type AttemptContext = "practice" | "diagnostic" | "mock" | "drill";
const CONTEXTS: AttemptContext[] = ["practice", "diagnostic", "mock", "drill"];

export function parseContext(value: unknown): AttemptContext {
  if (value === undefined || value === null || value === "") return "practice";
  if (typeof value === "string" && (CONTEXTS as string[]).includes(value)) return value as AttemptContext;
  throw new HttpError(400, "bad_request", "Unknown attempt context.");
}

/** A mock id must belong to the user and still be open. */
export async function checkMock(db: SupabaseClient, userId: string, mockId: unknown): Promise<string | null> {
  if (mockId === undefined || mockId === null || mockId === "") return null;
  if (typeof mockId !== "string") throw new HttpError(400, "bad_request", "Bad mock id.");
  const { data, error } = await db
    .from("mock_sessions")
    .select("id")
    .eq("id", mockId)
    .eq("user_id", userId)
    .is("completed_at", null)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, "not_found", "This mock exam is no longer open.");
  return data.id;
}

/**
 * Takes the AI credit for an attempt, or decides none is due:
 * - the first band-check attempt of a module is free (PRD Flow 6: the diagnostic is part of
 *   the free tier, on top of the 2 writing and 2 speaking checks);
 * - mock sets need Pro;
 * Returns whether a credit was taken, so it can be refunded if grading fails.
 */
export async function takeCredit(
  db: SupabaseClient,
  userId: string,
  kind: "writing" | "speaking",
  context: AttemptContext,
  testPurpose: string,
): Promise<boolean> {
  const { data: user, error } = await db.from("users").select("plan_status").eq("id", userId).single();
  if (error) throw error;
  if (testPurpose === "mock" && user.plan_status !== "pro") {
    throw new HttpError(402, "pro_required", "Full mock exams are part of Pro.");
  }
  if (context === "diagnostic" && testPurpose === "diagnostic") {
    const { count, error: countErr } = await db
      .from("user_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("module", kind)
      .eq("context", "diagnostic");
    if (countErr) throw countErr;
    if ((count ?? 0) === 0) return false;
  }
  const { data: ok, error: creditErr } = await db.rpc("consume_ai_credit", { p_user: userId, p_kind: kind });
  if (creditErr) throw creditErr;
  if (!ok) {
    throw new HttpError(
      402,
      "no_credits",
      kind === "writing"
        ? "You've used your free essay checks. Upgrade to Pro for unlimited grading."
        : "You're out of speaking credits. Upgrade to Pro or add a credit pack.",
    );
  }
  return true;
}

export async function refundCredit(db: SupabaseClient, userId: string, kind: "writing" | "speaking") {
  await db.rpc("refund_ai_credit", { p_user: userId, p_kind: kind });
}
