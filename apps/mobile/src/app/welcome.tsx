// Screen A1: Welcome & Splash. Layout from the Stitch "Splash" screen: a dark hero tile with
// the mascot and sound-wave bars, the wordmark and tagline, then the CTAs.
import { router } from "expo-router";
import { Text, View } from "react-native";

import { useBreakpoint } from "@/components/layout";
import { Mascot } from "@/components/Mascot";
import { Button, LegalNote, LinkButton, PageTitle, Pill, Screen } from "@/components/ui";

const BARS = [
  { h: 12, c: "bg-orange" },
  { h: 24, c: "bg-lime" },
  { h: 32, c: "bg-purple" },
  { h: 20, c: "bg-orange" },
  { h: 28, c: "bg-lime" },
  { h: 16, c: "bg-purple" },
];

export default function Welcome() {
  const { isDesktop } = useBreakpoint();
  const actions = (
    <View className="gap-4">
      <Button variant="lime" label="Get Started" onPress={() => router.push("/register")} />
      <View className="flex-row items-center justify-center gap-1">
        <Text className="font-regular text-sm text-muted">Already have an account?</Text>
        <LinkButton label="Log In" onPress={() => router.push("/login")} />
      </View>
      {/* On desktop the brand panel already shows the mascot, pitch and legal line. */}
      {isDesktop ? null : (
        <LegalNote text="IELTS-style practice. Not affiliated with IELTS, the British Council or IDP." />
      )}
    </View>
  );

  if (isDesktop) {
    return (
      <Screen width="auth">
        <View className="gap-8">
          <PageTitle title="Welcome" subtitle="Start with a free 15-minute band check, then get a daily plan built around your weak spots." />
          <View className="flex-row flex-wrap gap-2">
            <Pill tone="neutral" icon="school-outline" label="Academic" />
            <Pill tone="neutral" icon="airplane-outline" label="General Training" />
            <Pill tone="neutral" icon="shield-checkmark-outline" label="UKVI" />
          </View>
          {actions}
        </View>
      </Screen>
    );
  }

  return (
    <Screen width="auth" footer={actions}>
      <View className="flex-1 justify-center gap-6 py-6">
        <View className="items-center gap-4 rounded-card border-b-4 border-shade/40 bg-charcoal px-5 pb-6 pt-8">
          <Mascot mood="wave" size={110} glow />
          <View className="h-8 flex-row items-center gap-1.5" aria-hidden>
            {BARS.map((b, i) => (
              <View key={i} className={`w-1.5 rounded-full ${b.c}`} style={{ height: b.h }} />
            ))}
          </View>
          <Pill tone="neutral" icon="sparkles" label="Academic  |  General  |  UKVI" />
        </View>
        <View className="items-center gap-2">
          <Text className="text-center font-bold text-3xl text-ink">Master IELTS.{"\n"}Hit Your Target Band.</Text>
          <Text className="text-center font-regular text-base text-muted">
            AI examiner feedback for Writing & Speaking, plus targeted daily drills.
          </Text>
        </View>
      </View>
    </Screen>
  );
}
