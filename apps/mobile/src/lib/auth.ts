import { makeRedirectUri } from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";

import { supabase } from "./supabase";

WebBrowser.maybeCompleteAuthSession();

/** "Continue with Google" (screens A2/A3) using Supabase OAuth with PKCE. */
export async function signInWithGoogle(): Promise<void> {
  if (Platform.OS === "web") {
    // The page redirects to Google and back; supabase-js picks up the session from the URL.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) throw error;
    return;
  }

  const redirectTo = makeRedirectUri({ scheme: "ieltsprep" });
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success") return; // user closed the browser

  const code = new URL(result.url).searchParams.get("code");
  if (!code) throw new Error("Google sign-in didn't return a code.");
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) throw exchangeError;
}

/** Friendly text for Supabase auth errors. */
export function authErrorMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (/invalid login credentials/i.test(message)) return "Wrong email or password.";
  if (/email not confirmed/i.test(message)) return "Verify your email first. We sent you a 6-digit code.";
  if (/already registered/i.test(message)) return "An account with this email already exists. Log in instead.";
  if (/token has expired|invalid.*otp|otp.*invalid/i.test(message)) return "That code is wrong or expired.";
  if (/rate limit/i.test(message)) return "Too many tries. Please wait a minute.";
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

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
