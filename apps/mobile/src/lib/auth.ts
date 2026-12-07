import { makeRedirectUri } from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";

import { supabase } from "./supabase";

WebBrowser.maybeCompleteAuthSession();

/** "Continue with Google" (screens A2/A3) using Supabase OAuth with PKCE. */
export function signInWithGoogle(): Promise<void> {
  return googleOAuth("sign-in");
}

/**
 * Google OAuth with PKCE. "link" attaches Google to the signed-in guest instead of signing
 * in, so the guest's band estimate and plan stay on the same user.
 */
async function googleOAuth(mode: "sign-in" | "link"): Promise<void> {
  const start = (options: { redirectTo: string; skipBrowserRedirect?: boolean }) =>
    mode === "link"
      ? supabase.auth.linkIdentity({ provider: "google", options })
      : supabase.auth.signInWithOAuth({ provider: "google", options });

  if (Platform.OS === "web") {
    // The page redirects to Google and back; supabase-js picks up the session from the URL.
    const { error } = await start({ redirectTo: window.location.origin });
    if (error) throw error;
    return;
  }

  const redirectTo = makeRedirectUri({ scheme: "ieltsprep" });
  const { data, error } = await start({ redirectTo, skipBrowserRedirect: true });
  if (error) throw error;
  if (!data.url) throw new Error("Google sign-in didn't start.");

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success") return; // user closed the browser

  const code = new URL(result.url).searchParams.get("code");
  if (!code) throw new Error("Google sign-in didn't return a code.");
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) throw exchangeError;
}

// GUEST MODE ("try before sign-up"). "Get Started" signs in anonymously; "Save your
// progress" adds an email or Google to that same user, so nothing has to be copied.

/** True for an anonymous guest: no email or Google attached yet. */
export function isGuestUser(user: { is_anonymous?: boolean } | null | undefined): boolean {
  return user?.is_anonymous === true;
}

export async function startAsGuest(): Promise<void> {
  const { error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
}

/** Step 1: emails a 6-digit code to the address the guest wants to save to. */
export async function saveProgressWithEmail(email: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ email });
  if (error) throw error;
}

/**
 * Step 2: confirms the code, then sets the password (Supabase only allows a password once
 * the email is verified) and refreshes the session so it is no longer a guest one.
 */
export async function confirmSaveCode(email: string, code: string, password: string): Promise<void> {
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "email_change" });
  if (error) throw error;
  const { error: pwError } = await supabase.auth.updateUser({ password });
  if (pwError) throw pwError;
  await supabase.auth.refreshSession();
}

export async function saveProgressWithGoogle(): Promise<void> {
  await googleOAuth("link");
  if (Platform.OS !== "web") await supabase.auth.refreshSession();
}

export const GOOGLE_TAKEN_MESSAGE = "This Google account already has an account. Log in with Google instead.";

/** Friendly text for errors while saving a guest's progress. */
export function saveProgressErrorMessage(err: unknown): string {
  const code = (err as { code?: string } | null)?.code;
  if (code === "email_exists" || /already (been )?registered/i.test(String((err as Error)?.message ?? ""))) {
    return EXISTING_ACCOUNT_MESSAGE;
  }
  if (code === "identity_already_exists") return GOOGLE_TAKEN_MESSAGE;
  return authErrorMessage(err);
}

/** Friendly text for Supabase auth errors. */
export function authErrorMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (/invalid login credentials/i.test(message)) return "Wrong email or password.";
  if (/email not confirmed/i.test(message)) return "Verify your email first. We sent you a 6-digit code.";
  if (/already registered/i.test(message)) return "An account with this email already exists. Log in instead.";
  if (/token has expired|invalid.*otp|otp.*invalid/i.test(message)) return "That code is wrong or expired.";
  if (/rate limit/i.test(message)) return "Too many tries. Please wait a minute.";
  // Supabase reports mail-provider failures as "Error sending confirmation/recovery/... email".
  if (/error sending .*email/i.test(message)) return "We couldn't send your code right now. Please try again in a few minutes.";
  if (/network|fetch/i.test(message)) return "No connection. Check your internet and try again.";
  return message;
}

/** Password rules shown as the live checklist on A3/A6 (server enforces the same). */
export function passwordChecks(password: string, confirm: string) {
  return {
    length: password.length >= 8,
    number: /\d/.test(password),
    letter: /[a-z]/i.test(password),
    match: password.length > 0 && password === confirm,
  };
}

/**
 * True when signUp hit an email that already has a confirmed account. Supabase then
 * returns a fake success (no error, no email) with an empty identities list; this is
 * the check its docs suggest, so the app can say "log in instead".
 */
export function isExistingAccount(user: { identities?: unknown[] | null } | null | undefined): boolean {
  return !!user && Array.isArray(user.identities) && user.identities.length === 0;
}

export const EXISTING_ACCOUNT_MESSAGE = "This email already has an account. Log in, or reset your password if you forgot it.";

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Permanently deletes the signed-in account (Google Play requires this in the app). The
 * delete-account Edge Function removes the user's recordings and their auth user, which
 * cascades to every row they own. Then the local session is dropped, which sends the app
 * back to Welcome. The server session no longer exists, so only the local one is cleared.
 */
export async function deleteMyAccount(): Promise<void> {
  const { error } = await supabase.functions.invoke("delete-account", { body: {} });
  if (error) throw error;
  await supabase.auth.signOut({ scope: "local" });
}
