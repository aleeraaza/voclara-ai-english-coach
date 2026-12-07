// One skill's page: a stats strip (recent band, sets done, last practised), then its
// practice sets as one flat list with Free / PRO chips and your best band. Writing has a
// filter for Academic or General Training (Practice Hub filters, PRD Screen 4).
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { IconChip, ListCard, ListRow, Screen, TopBar } from "@/components/ui";
import { officialBand } from "@/lib/placement";
import { type Module, useRecentAttempts } from "@/lib/practice";
import { useProfile } from "@/lib/profile";
import { MODULE_LABEL } from "@/lib/tags";
import { useBestBands, useTestList } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

const MODULES: Module[] = ["listening", "reading", "writing", "speaking"];
const ABOUT: Record<Module, string> = {
  listening: "Each recording plays once, like the real test. Wrong answers replay the exact moment.",
  reading: "Every answer comes with the proof sentence highlighted in the passage.",
  writing: "Graded on all 4 criteria, with line-by-line fixes.",
  speaking: "Parts 1 to 3 with the AI examiner.",
};

function lastPractised(iso: string | undefined): string {
  if (!iso) return "Not yet";
  const d = new Date(iso);
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View className="flex-1 items-center gap-0.5">
      <Text className="font-bold text-lg text-ink">{value}</Text>
      <Text className="font-regular text-xs text-muted">{label}</Text>
    </View>
  );
}

function Chip({ label, tone }: { label: string; tone: "free" | "pro" }) {
  return (
    <View className={cn("rounded-full px-2.5 py-1", tone === "free" ? "bg-lime" : "bg-inverse")}>
      <Text className={cn("font-semibold text-[11px]", tone === "free" ? "text-charcoal" : "text-on-inverse")}>{label}</Text>
    </View>
  );
}

export default function SetList() {
  const { module: raw } = useLocalSearchParams<{ module: string }>();
  const module = (MODULES as string[]).includes(raw ?? "") ? (raw as Module) : "reading";
  const { colors } = useAppTheme();
  const { data: profile } = useProfile();
  const list = useTestList(module);
  const best = useBestBands();
  const recent = useRecentAttempts(40);
  const [filter, setFilter] = useState<"all" | "academic" | "general">("all");
  const pro = profile?.plan_status === "pro";
  const metered = module === "writing" || module === "speaking";
  const sets = (list.data ?? []).filter((t) => filter === "all" || t.test_type === "both" || t.test_type === filter);
  const mine = (recent.data ?? []).filter((a) => a.module === module);
  const avg = mine.length ? officialBand(mine.slice(0, 3).map((a) => a.overall_band)) : null;
  const credits = (module === "writing" ? profile?.writing_credits : profile?.speaking_credits) ?? 0;

  return (
    <Screen width="form">
      <TopBar onBack={() => (router.canGoBack() ? router.back() : router.replace("/practice"))} title={MODULE_LABEL[module]} />
      <View className="gap-5 pt-2">
        <Text className="font-regular text-sm text-muted">{ABOUT[module]}</Text>
        <View className="flex-row rounded-card border border-line py-3.5">
          <Stat value={avg != null ? avg.toFixed(1) : "–"} label="Recent band" />
          <Stat value={`${mine.length}`} label="Sets done" />
          <Stat value={lastPractised(mine[0]?.created_at)} label="Last practised" />
        </View>

        {metered ? (
          <View className="flex-row items-center gap-3 rounded-card bg-lime/15 p-3.5">
            <IconChip icon="sparkles-outline" tone="lime" size={32} />
            <Text className="flex-1 font-medium text-sm text-ink">
              {pro
                ? "Unlimited AI grading with Pro."
                : module === "writing"
                  ? `${credits} free AI essay check${credits === 1 ? "" : "s"} left.`
                  : `${credits} AI speaking check${credits === 1 ? "" : "s"} left. One full test uses one.`}
            </Text>
          </View>
        ) : null}

        {module === "writing" ? (
          <View className="flex-row gap-2">
            {(["all", "academic", "general"] as const).map((f) => (
              <Pressable
                key={f}
                onPress={() => setFilter(f)}
                accessibilityRole="radio"
                accessibilityState={{ checked: filter === f }}
                className={cn("rounded-full border px-4 py-2", filter === f ? "border-inverse bg-inverse" : "border-line bg-card")}
              >
                <Text className={cn("font-semibold text-sm", filter === f ? "text-on-inverse" : "text-ink")}>
                  {f === "all" ? "All" : f === "academic" ? "Academic" : "General"}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <View className="gap-2.5">
          <Text className="font-semibold text-[17px] text-ink">Practice</Text>
          {list.isPending ? <Text className="font-regular text-sm text-muted">Loading sets...</Text> : null}
          {list.isError ? <Text className="font-regular text-sm text-danger">Couldn&apos;t load sets. Check your connection.</Text> : null}
          {sets.length ? (
            <ListCard>
              {sets.map((t, i) => {
                const locked = !pro && !metered && !t.is_free;
                const b = best.data?.[t.id];
                const minutes = t.time_limit_seconds ? ` · ${Math.round(t.time_limit_seconds / 60)} min` : "";
                const level = t.difficulty.charAt(0).toUpperCase() + t.difficulty.slice(1);
                return (
                  <ListRow
                    key={t.id}
                    icon={b ? "checkmark" : module === "listening" ? "headset-outline" : module === "reading" ? "book-outline" : module === "writing" ? "create-outline" : "mic-outline"}
                    tone={b ? "success" : "neutral"}
                    title={t.title}
                    subtitle={b ? `Done · best ${b.best.toFixed(1)}` : `${level}${minutes}`}
                    right={
                      locked ? (
                        <Chip label="PRO" tone="pro" />
                      ) : t.is_free && !pro && !metered ? (
                        <Chip label="Free" tone="free" />
                      ) : (
                        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                      )
                    }
                    onPress={() => (locked ? router.push("/paywall") : router.push({ pathname: "/test/[id]", params: { id: t.id } }))}
                    last={i === sets.length - 1}
                  />
                );
              })}
            </ListCard>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}
