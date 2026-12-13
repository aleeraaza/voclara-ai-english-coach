// "/" sends people to the one screen their auth state allows (see src/lib/startRoute.ts).
// It navigates on the next frame instead of rendering <Redirect>: when the auth guards
// change (a guest starts, or Google sign-in finishes) the Stack swaps its screens and
// lands here in the same render, and a <Redirect> fired then was dropped, leaving a blank
// page at "/". By the next frame the Stack has its new screens and the replace sticks.
import { router, useRootNavigationState } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";

import { useProfile } from "@/lib/profile";
import { startRoute } from "@/lib/startRoute";
import { useAuthStore } from "@/store/useAuthStore";

export default function Index() {
  const signedIn = useAuthStore((s) => !!s.session);
  const recovering = useAuthStore((s) => s.recovering);
  const profile = useProfile();
  const navReady = !!useRootNavigationState()?.key;
  const target = startRoute({ signedIn, recovering, onboarded: !!profile.data?.onboarded_at });

  useEffect(() => {
    if (!navReady) return;
    const id = requestAnimationFrame(() => router.replace(target));
    return () => cancelAnimationFrame(id);
  }, [navReady, target]);

  return <View className="flex-1 bg-surface" />;
}
