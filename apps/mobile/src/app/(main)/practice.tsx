// Screen 4: Practice Hub. A 2x2 bento of the four skills, the weekly mock banner, and
// horizontal micro-drill cards (PRD Screen 4).
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";

import { useBreakpoint } from "@/components/layout";
import { MascotSay } from "@/components/MascotSay";
import type { IconName } from "@/components/ui";
import { cx, PageTitle, Screen, SectionLabel, Tag } from "@/components/ui";
import { type Module, useModuleCounts, useRecentAttempts } from "@/lib/practice";
import { useProfile } from "@/lib/profile";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

const CARDS: { module: Module; title: string; icon: IconName; box: string; fg: string; text: string; sub: string }[] = [
  { module: "listening", title: "Listening", icon: "headset", box: "bg-purple", fg: brand.white, text: "text-white", sub: "text-white" },
  { module: "reading", title: "Reading", icon: "book", box: "bg-lime", fg: brand.charcoal, text: "text-charcoal", sub: "text-charcoal" },
  { module: "writing", title: "Writing", icon: "create", box: "bg-orange", fg: brand.charcoal, text: "text-charcoal", sub: "text-charcoal" },
  { module: "speaking", title: "Speaking", icon: "mic", box: "bg-charcoal", fg: brand.lime, text: "text-white", sub: "text-white" },
];

export default function Practice() {
  const counts = useModuleCounts();
  const { data: profile } = useProfile();
  const recent = useRecentAttempts(20);
  const { isTablet } = useBreakpoint();
  const { colors } = useAppTheme();
  const pro = profile?.plan_status === "pro";
  const lastObjective = recent.data?.find((a) => a.module === "reading" || a.module === "listening");

  function caption(m: Module) {
    if (m === "writing") return pro ? "Unlimited AI grading" : "AI Examiner Ready";
    if (m === "speaking") {
      const n = profile?.speaking_credits ?? 0;
      return `${n} AI Credit${n === 1 ? "" : "s"} Left`;
    }
    const n = counts.data?.[m];
    return n === undefined ? " " : `${n} ${m === "listening" ? "Tests" : "Passages"}`;
  }

  const drills: { title: string; sub: string; icon: IconName; onPress: () => void }[] = [
    { title: "Micro drills", sub: "5-minute skill fixes", icon: "flash", onPress: () => router.push("/drills") },
    {
      title: "Recent mistakes",
      sub: lastObjective ? "Review your last test" : "Take a test first",
      icon: "refresh",
      onPress: () => lastObjective && router.push({ pathname: "/review/[id]", params: { id: lastObjective.id } }),
    },
    {
      title: profile?.diagnostic_completed_at ? "Band check results" : "Free band check",
      sub: "All four skills in 15 min",
      icon: "speedometer",
      onPress: () => router.push("/band-check"),
    },
  ];

  return (
    <Screen bottomInset={false}>
      <View className="pb-2 pt-4">
        <PageTitle title="Practice Hub" subtitle="Choose a skill to work on today." />
      </View>
      <View className="mt-2">
        {/* The mascot suggests a next step from what the student has done so far. */}
        {!profile?.diagnostic_completed_at ? (
          <MascotSay mood="wave" text="New here? Start with the free band check. It finds your weak spots." />
        ) : lastObjective ? (
          <MascotSay mood="curious" text="Welcome back! Pick a skill, or fix your recent mistakes below." />
        ) : (
          <MascotSay mood="think" text="Pick a skill to practise. Short on time? Try a 5-minute drill." />
        )}
      </View>

      <View className="mt-4 flex-row flex-wrap gap-3">
        {CARDS.map((c) => (
          <Pressable
            key={c.module}
            onPress={() => router.push({ pathname: "/sets/[module]", params: { module: c.module } })}
            accessibilityRole="button"
            accessibilityLabel={c.title}
            className={cx(
              "min-h-36 justify-between gap-6 rounded-card border-b-4 border-shade/20 p-4 active:opacity-90",
              isTablet ? "min-w-[22%]" : "min-w-[45%]",
              "flex-1",
              c.box,
            )}
          >
            <View className="h-12 w-12 items-center justify-center rounded-full bg-white/20">
              <Ionicons name={c.icon} size={24} color={c.fg} />
            </View>
            <View className="gap-0.5">
              <Text className={cx("font-bold text-xl", c.text)}>{c.title}</Text>
              <Text className={cx("font-medium text-sm", c.sub)}>{caption(c.module)}</Text>
            </View>
          </Pressable>
        ))}
      </View>

      <Pressable
        onPress={() => router.push("/mock")}
        accessibilityRole="button"
        className="mt-4 flex-row items-center gap-3.5 rounded-card border-2 border-line bg-card p-4 active:opacity-80"
      >
        <View className="h-14 w-14 items-center justify-center rounded-field bg-purple/20">
          <Ionicons name="timer-outline" size={26} color={colors.purpleText} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="font-bold text-lg text-ink">Weekly Full-Length Mock</Text>
          <Text className="font-regular text-sm text-muted">All four skills in exam order</Text>
        </View>
        <Tag tone={pro ? "lime" : "orange"} label={pro ? "Start" : "Pro"} />
      </Pressable>

      <View className="mt-6">
        <SectionLabel label="Micro drills" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-3" contentContainerClassName="gap-3">
        {drills.map((d) => (
          <Pressable
            key={d.title}
            onPress={d.onPress}
            accessibilityRole="button"
            className="w-48 gap-3 rounded-card border-2 border-line bg-card p-4 active:opacity-80"
          >
            <Ionicons name={d.icon} size={22} color={colors.limeText} />
            <View className="gap-0.5">
              <Text className="font-bold text-base text-ink">{d.title}</Text>
              <Text className="font-regular text-sm text-muted">{d.sub}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>

      {counts.isError ? (
        <Text className="mt-4 font-regular text-sm text-danger">Couldn&apos;t load practice sets. Check your connection.</Text>
      ) : null}
    </Screen>
  );
}
