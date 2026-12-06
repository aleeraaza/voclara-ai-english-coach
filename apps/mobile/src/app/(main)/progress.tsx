// Screen 8: Progress & Weakness Analytics. Range switcher, band trend line, a bar per skill
// (latest band against the target), top weaknesses with a drill button, and history.
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { TrendChart } from "@/components/TrendChart";
import type { IconName, Tone } from "@/components/ui";
import { Card, ListCard, ListRow, PageTitle, ProgressBar, Screen, SectionLabel, StatTile } from "@/components/ui";
import { type Module, MODULES, useRecentAttempts, useWeaknesses } from "@/lib/practice";
import { useProfile } from "@/lib/profile";
import { tagLabel } from "@/lib/tags";
import { cn } from "@/lib/utils";

const MODULE: Record<Module, { label: string; icon: IconName; tone: Tone; bar: "lime" | "orange" | "purple" }> = {
  listening: { label: "Listening", icon: "headset", tone: "purple", bar: "purple" },
  reading: { label: "Reading", icon: "book", tone: "lime", bar: "lime" },
  writing: { label: "Writing", icon: "create", tone: "orange", bar: "orange" },
  speaking: { label: "Speaking", icon: "mic", tone: "neutral", bar: "purple" },
};
const RANGES = [
  { key: "7", label: "7 Days", days: 7 },
  { key: "30", label: "30 Days", days: 30 },
  { key: "all", label: "All Time", days: 100000 },
] as const;

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export default function Progress() {
  const attempts = useRecentAttempts(200);
  const weaknesses = useWeaknesses(3);
  const { data: profile } = useProfile();
  const [range, setRange] = useState<(typeof RANGES)[number]["key"]>("30");
  const days = RANGES.find((r) => r.key === range)!.days;
  const [now] = useState(() => Date.now());
  const since = now - days * 86_400_000;
  const all = attempts.data ?? [];
  const list = all.filter((a) => new Date(a.created_at).getTime() >= since);
  const empty = attempts.isSuccess && all.length === 0;
  const target = profile?.target_band ?? 7;

  const trend = [...list].reverse().map((a) => a.overall_band).slice(-20);
  const avg = list.length ? list.reduce((s, a) => s + a.overall_band, 0) / list.length : null;
  const latest = (m: Module) => all.find((a) => a.module === m)?.overall_band;

  return (
    <Screen bottomInset={false}>
      <View className="pb-2 pt-4">
        <PageTitle title="Progress" subtitle="Your bands over time and what to fix next" />
      </View>

      <View className="mt-4 flex-row rounded-full bg-field p-1">
        {RANGES.map((r) => (
          <Pressable
            key={r.key}
            onPress={() => setRange(r.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: range === r.key }}
            className={cn("h-10 flex-1 items-center justify-center rounded-full", range === r.key && "bg-charcoal")}
          >
            <Text className={cn("font-bold text-sm", range === r.key ? "text-white" : "text-ink")}>{r.label}</Text>
          </Pressable>
        ))}
      </View>

      <View className="mt-4 flex-row gap-3">
        <StatTile value={avg === null ? "-" : avg.toFixed(1)} label="Average band" />
        <StatTile value={String(list.length)} label="Graded" />
        <StatTile value={String(profile?.streak_count ?? 0)} label="Day streak" />
      </View>

      {empty ? (
        <Card className="mt-4 items-center gap-3">
          <Mascot mood="think" size={72} />
          <Text className="text-center font-bold text-base text-ink">No scores yet</Text>
          <Text className="text-center font-regular text-sm text-muted">
            Finish a practice task and your band trend and weak areas will show up here.
          </Text>
        </Card>
      ) : null}

      {trend.length > 0 ? (
        <Card className="mt-4 gap-3">
          <SectionLabel label="Band score trend" />
          <TrendChart bands={trend} target={target} />
        </Card>
      ) : null}

      {!empty ? (
        <Card className="mt-4 gap-4">
          <SectionLabel label="Skills" />
          {MODULES.map((m) => {
            const b = latest(m);
            return (
              <View key={m} className="gap-1.5">
                <View className="flex-row justify-between">
                  <Text className="font-semibold text-sm text-ink">{MODULE[m].label}</Text>
                  <Text className="font-medium text-sm text-muted">{b === undefined ? "Not tried yet" : `Band ${b.toFixed(1)} of ${target.toFixed(1)}`}</Text>
                </View>
                <ProgressBar value={b === undefined ? 0 : b / target} tone={MODULE[m].bar} />
              </View>
            );
          })}
        </Card>
      ) : null}

      {weaknesses.data && weaknesses.data.length > 0 ? (
        <>
          <View className="mt-6">
            <SectionLabel label="Top weaknesses to fix" />
          </View>
          <Card className="mt-3 gap-4">
            {weaknesses.data.map((w) => (
              <View key={w.skill_tag} className="flex-row items-center gap-3">
                <View className="flex-1 gap-2">
                  <View className="flex-row justify-between gap-2">
                    <Text className="flex-1 font-bold text-base text-ink">{tagLabel(w.skill_tag)}</Text>
                    <Text className="font-medium text-sm text-muted">{Math.round(w.accuracy_percent)}%</Text>
                  </View>
                  <ProgressBar value={w.accuracy_percent / 100} tone="orange" />
                </View>
                <Pressable
                  onPress={() => router.push({ pathname: "/drills", params: { tag: w.skill_tag } })}
                  accessibilityRole="button"
                  accessibilityLabel={`Drill ${tagLabel(w.skill_tag)}`}
                  className="rounded-full bg-lime px-3 py-1.5"
                >
                  <Text className="font-bold text-xs text-charcoal">Drill</Text>
                </Pressable>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {list.length > 0 ? (
        <>
          <View className="mt-6">
            <SectionLabel label="History" />
          </View>
          <View className="mt-3">
            <ListCard>
              {list.slice(0, 30).map((a, i, arr) => (
                <ListRow
                  key={a.id}
                  icon={MODULE[a.module].icon}
                  tone={MODULE[a.module].tone}
                  title={MODULE[a.module].label}
                  subtitle={shortDate(a.created_at)}
                  last={i === arr.length - 1}
                  onPress={() => router.push({ pathname: "/review/[id]", params: { id: a.id } })}
                  right={<Text className="font-bold text-lg text-lime-text">{a.overall_band.toFixed(1)}</Text>}
                />
              ))}
            </ListCard>
          </View>
        </>
      ) : null}
    </Screen>
  );
}
