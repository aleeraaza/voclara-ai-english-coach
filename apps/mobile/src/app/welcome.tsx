// Screen A1: Welcome. The first screen a student ever sees, built on the pattern the big
// learning apps use: a large friendly mascot that greets you in a typing speech bubble,
// the four skills floating around it, one clear promise, and two full-width buttons
// ("I already have an account" is a real button, not a small link).
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect } from "react";
import { Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { useBreakpoint } from "@/components/layout";
import { Mascot } from "@/components/Mascot";
import { useTypewriter } from "@/components/MascotSay";
import { Button, type IconName, LegalNote, LinkButton, PageTitle, Pill, Screen } from "@/components/ui";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";

const GREETING = "Hi! I'm your IELTS study buddy.";

const SKILLS: { icon: IconName; label: string; box: string; fg: string; spot: string; delay: number }[] = [
  { icon: "headset", label: "Listening", box: "bg-purple", fg: brand.white, spot: "left-0 top-3", delay: 0 },
  { icon: "book", label: "Reading", box: "bg-lime", fg: brand.charcoal, spot: "right-0 top-10", delay: 400 },
  { icon: "create", label: "Writing", box: "bg-orange", fg: brand.charcoal, spot: "bottom-8 left-2", delay: 800 },
  { icon: "mic", label: "Speaking", box: "bg-white", fg: brand.charcoal, spot: "bottom-1 right-3", delay: 1200 },
];

/** A skill bubble that drifts up and down, each on its own beat. */
function FloatingSkill({ icon, label, box, fg, spot, delay }: (typeof SKILLS)[number]) {
  const reduced = useReducedMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    y.value = withDelay(delay, withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [delay, reduced, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -6 * y.value }] }));
  // Reanimated's Animated.View doesn't take NativeWind classNames, so plain Views carry
  // the position and colours and the animated wrapper only moves.
  return (
    <View className={cn("absolute", spot)} accessible accessibilityLabel={label}>
      <Animated.View style={style}>
        <View className={cn("h-12 w-12 items-center justify-center rounded-full border-b-4 border-shade/20", box)}>
          <Ionicons name={icon} size={22} color={fg} />
        </View>
      </Animated.View>
    </View>
  );
}

function Hero() {
  const shown = useTypewriter(GREETING);
  return (
    <View className="items-center gap-3 rounded-card border-b-4 border-shade/40 bg-charcoal px-5 pb-6 pt-6">
      {/* Speech bubble with a tail pointing down at the mascot. */}
      <View accessible accessibilityLabel={GREETING} className="items-center">
        <View className="rounded-card border-2 border-white/15 bg-white/10 px-4 py-2.5">
          <Text className="font-bold text-base text-white">
            {GREETING.slice(0, shown)}
            <Text style={{ opacity: 0 }}>{GREETING.slice(shown)}</Text>
          </Text>
        </View>
        <View className="-mt-1.5 h-3 w-3 rotate-45 border-b-2 border-r-2 border-white/15 bg-charcoal" />
      </View>
      <View className="h-52 w-full items-center justify-center">
        {SKILLS.map((s) => (
          <FloatingSkill key={s.label} {...s} />
        ))}
        <Mascot mood={shown < GREETING.length ? "wave" : "celebrate"} size={120} glow talking={shown < GREETING.length} />
      </View>
      <Pill tone="neutral" icon="sparkles" label="Academic  |  General  |  UKVI" />
    </View>
  );
}

export default function Welcome() {
  const { isDesktop } = useBreakpoint();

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
          <View className="gap-4">
            <Button variant="lime" label="Get Started" onPress={() => router.push("/register")} />
            <View className="flex-row items-center justify-center gap-1">
              <Text className="font-regular text-sm text-muted">Already have an account?</Text>
              <LinkButton label="Log In" onPress={() => router.push("/login")} />
            </View>
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      width="auth"
      footer={
        <View className="gap-3">
          <Button variant="lime" label="Get Started" onPress={() => router.push("/register")} />
          <Button variant="outline" label="I already have an account" onPress={() => router.push("/login")} />
          <LegalNote text="IELTS-style practice. Not affiliated with IELTS, the British Council or IDP." />
        </View>
      }
    >
      <View className="flex-1 justify-center gap-6 py-4">
        <Hero />
        <View className="items-center gap-2">
          <Text className="text-center font-bold text-3xl text-ink">Hit your target band,{"\n"}one day at a time.</Text>
          <Text className="text-center font-regular text-base text-muted">
            Free 15-minute band check, then a daily plan built around your weak spots.
          </Text>
        </View>
      </View>
    </Screen>
  );
}
