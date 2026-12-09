import type { Session } from "@supabase/supabase-js";
import { create } from "zustand";

interface AuthState {
  session: Session | null;
  /** True once the saved session has been read at start-up. */
  initialized: boolean;
  /** True between a verified reset code and saving the new password (screen A6). */
  recovering: boolean;
  /** Email waiting for a 6-digit code, and why (screen A5). */
  pendingEmail: string | null;
  pendingPurpose: "signup" | "recovery" | null;
  setSession: (session: Session | null) => void;
  setInitialized: () => void;
  setRecovering: (recovering: boolean) => void;
  setPending: (email: string | null, purpose: "signup" | "recovery" | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  initialized: false,
  recovering: false,
  pendingEmail: null,
  pendingPurpose: null,
  setSession: (session) => set({ session }),
  setInitialized: () => set({ initialized: true }),
  setRecovering: (recovering) => set({ recovering }),
  setPending: (pendingEmail, pendingPurpose) => set({ pendingEmail, pendingPurpose }),
}));

/** True for a guest: signed in anonymously from "Get Started", no email or Google yet. */
export const useIsGuest = () => useAuthStore((s) => s.session?.user.is_anonymous === true);
