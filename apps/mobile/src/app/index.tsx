// "/" sends people to the one screen their auth state allows (see src/lib/startRoute.ts).
import { Redirect } from "expo-router";

import { useProfile } from "@/lib/profile";
import { startRoute } from "@/lib/startRoute";
import { useAuthStore } from "@/store/useAuthStore";

export default function Index() {
  const signedIn = useAuthStore((s) => !!s.session);
  const recovering = useAuthStore((s) => s.recovering);
  const profile = useProfile();
  return <Redirect href={startRoute({ signedIn, recovering, onboarded: !!profile.data?.onboarded_at })} />;
}
