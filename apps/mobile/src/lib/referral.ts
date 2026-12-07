// Friend referrals: each student has a code; a friend with a saved account enters it once
// (within 14 days of joining) and both get one speaking credit. The rules live in the
// database (redeem_referral); this file only calls it and words the answers.
import AsyncStorage from "@react-native-async-storage/async-storage";

import { normaliseCode } from "./share";
import { supabase } from "./supabase";

const PENDING_KEY = "pending-referral-code";

const MESSAGES: Record<string, string> = {
  account_required: "Save your progress first, then enter your friend's code.",
  already_redeemed: "You've already used a friend's code.",
  too_late: "Friend codes can only be used in your first 14 days.",
  invalid_code: "We couldn't find that code. Check it with your friend.",
  own_code: "That's your own code. Share it with a friend instead!",
};

/** Turns a redeem_referral error into words for the student. */
export function referralErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : typeof err === "object" && err && "message" in err ? String(err.message) : String(err);
  for (const [code, text] of Object.entries(MESSAGES)) if (msg.includes(code)) return text;
  if (/fetch|network/i.test(msg)) return "You're offline. Check your connection and try again.";
  return "Something went wrong. Please try again.";
}

/** A code looks right: 8 letters or numbers once spaces are removed. */
export function isReferralCode(input: string): boolean {
  return /^[A-Z0-9]{8}$/.test(normaliseCode(input));
}

/** Redeems a friend's code for the signed-in (saved) account. Throws with a friendly message. */
export async function redeemReferral(input: string): Promise<void> {
  const { error } = await supabase.rpc("redeem_referral", { p_code: normaliseCode(input) });
  if (error) throw new Error(referralErrorMessage(error));
}

/** A guest typed a code while saving their progress: keep it until the account is saved. */
export async function setPendingReferral(input: string): Promise<void> {
  if (isReferralCode(input)) await AsyncStorage.setItem(PENDING_KEY, normaliseCode(input));
}

/** Redeems a code kept by setPendingReferral, once the account is saved. Quiet on failure. */
export async function redeemPendingReferral(): Promise<boolean> {
  const code = await AsyncStorage.getItem(PENDING_KEY);
  if (!code) return false;
  await AsyncStorage.removeItem(PENDING_KEY);
  try {
    await redeemReferral(code);
    return true;
  } catch {
    return false;
  }
}
