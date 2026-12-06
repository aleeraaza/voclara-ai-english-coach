// List of practice sets for one skill, with best band, free/Pro badges and a filter for
// Academic or General Training (Practice Hub filters, PRD Screen 4).
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Card, IconButton, PageTitle, Screen, Tag } from "@/components/ui";
import type { Module } from "@/lib/practice";
import { useProfile } from "@/lib/profile";
import { MODULE_LABEL } from "@/lib/tags";
import { useBestBands, useTestList } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

const MODULES: Module[] = ["listening", "reading", "writing", "speaking"];
const ABOUT: Record<Module, string> = {
  listening: "Each recording plays once, like the real test. Wrong answers come with a replay of the exact moment.",
  reading: "Every answer comes with the proof sentence highlighted in the passage.",
  writing: "Graded on all four criteria with line-by-line fixes and a Band 8 rewrite.",
  speaking: "Parts 1 to 3 with the AI examiner. Fluency, vocabulary, grammar and pronunciation.",
};

export default function SetList() {
  const { module: raw } = useLocalSearchParams<{ module: string }>();
  const module = (MODULES as string[]).includes(raw ?? "") ? (raw as Module) : "reading";
  const { colors } = useAppTheme();
  const { data: profile } = useProfile();
  const list = useTestList(module);
  const best = useBestBands();
  const [filter, setFilter] = useState<"all" | "academic" | "general">("all");
  const pro = profile?.plan_status === "pro";
  const metered = module === "writing" || module === "speaking";
  const sets = (list.data ?? []).filter((t) => filter === "all" || t.test_type === "both" || t.test_type === filter);

  return (
    <Screen width="form">
      <View className="h-16 flex-row items-center">
        <IconButton icon="arrow-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/practice"))} />
      </View>
      <View className="gap-5">
        <PageTitle title={MODULE_LABEL[module]} subtitle={ABOUT[module]} />
        {module === "writing" ? (
          <View className="flex-row gap-2">
            {(["all", "academic", "general"] as const).map((f) => (
              <Pressable
                key={f}
                onPress={() => setFilter(f)}
                className={cn("rounded-full border-2 px-4 py-2", filter === f ? "border-charcoal bg-charcoal" : "border-line bg-card")}
              >
                <Text className={cn("font-bold text-sm", filter === f ? "text-white" : "text-ink")}>
                  {f === "all" ? "All" : f === "academic" ? "Academic" : "General"}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        {metered ? (
          <Card className="flex-row items-center gap-3">
            <Ionicons name="sparkles" size={20} color={colors.purpleText} />
            <Text className="flex-1 font-medium text-sm text-ink">
              {module === "writing"
                ? pro
                  ? "Unlimited AI essay grading with Pro."
                  : `${profile?.writing_credits ?? 0} free AI essay checks left.`
                : `${profile?.speaking_credits ?? 0} AI speaking credits left. One full test uses one credit.`}
            </Text>
          </Card>
        ) : null}
        <View className="gap-3">
          {list.isPending ? <Text className="font-regular text-sm text-muted">Loading sets...</Text> : null}
          {list.isError ? <Text className="font-regular text-sm text-danger">Couldn&apos;t load sets. Check your connection.</Text> : null}
          {sets.map((t, i) => {
            const locked = !pro && !metered && !t.is_free;
            const b = best.data?.[t.id];
            return (
              <Pressable
                key={t.id}
                onPress={() => (locked ? router.push("/paywall") : router.push({ pathname: "/test/[id]", params: { id: t.id } }))}
                accessibilityRole="button"
                accessibilityLabel={`${t.title}${locked ? ", Pro" : ""}`}
                className="flex-row items-center gap-3 rounded-card border-2 border-b-4 border-line bg-card p-4 active:opacity-80"
              >
                <View className="h-11 w-11 items-center justify-center rounded-full bg-field">
                  <Text className="font-bold text-base text-ink">{i + 1}</Text>
                </View>
                <View className="flex-1 gap-1">
                  <Text className="font-bold text-base text-ink">{t.title}</Text>
                  <View className="flex-row flex-wrap gap-1.5">
                    <Tag label={t.difficulty} />
                    {t.time_limit_seconds ? <Tag label={`${Math.round(t.time_limit_seconds / 60)} min`} /> : null}
                    {b ? <Tag tone="lime" label={`Best ${b.best.toFixed(1)}`} /> : null}
                  </View>
                </View>
                {locked ? (
                  <Tag tone="orange" label="Pro" />
                ) : t.is_free && !pro && !metered ? (
                  <Tag tone="success" label="Free" />
                ) : (
                  <Ionicons name="chevron-forward" size={20} color={colors.muted} />
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}
