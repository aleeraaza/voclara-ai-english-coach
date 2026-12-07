// Screen 8: Progress & Weakness Analytics. A range switcher, one trend card (average band,
// change over the range, target line), a row per skill (latest band against the target),
// the weak spots to fix with a drill button, and the history.
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { TrendChart } from "@/components/TrendChart";
import { type IconName, IconChip, ListCard, ListRow, Screen, type Tone } from "@/components/ui";
import { type Module, MODULES, useRecentAttempts, useWeaknesses } from "@/lib/practice";
import { useProfile } from "@/lib/profile";
import { EARLY_SIGN_MIN } from "@/lib/taskReason";
import { tagLabel } from "@/lib/tags";
import { cn } from "@/lib/utils";

const MODULE: Record<Module, { label: string; icon: IconName; tone: Tone }> = {
  listening: { label: "Listening", icon: "headset-outline", tone: "purple" },
  reading: { label: "Reading", icon: "book-outline", tone: "lime" },
  writing: { label: "Writing", icon: "create-outline", tone: "orange" },
  speaking: { label: "Speaking", icon: "mic-outline", tone: "success" },
};
const RANGES = [
  { key: "7", label: "7 days", days: 7 },
  { key: "30", label: "30 days", days: 30 },
  { key: "all", label: "All time", days: 100000 },
] as const;

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

function Head({ title }: { title: string }) {
  return <Text className="mb-2.5 mt-6 font-semibold text-[17px] text-ink">{title}</Text>;
}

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
  const change = trend.length >= 2 ? trend[trend.length - 1] - trend[0] : null;
  const latest = (m: Module) => all.find((a) => a.module === m)?.overall_band;
  const rangeLabel = RANGES.find((r) => r.key === range)!.label.toLowerCase();

  return (
    <Screen bottomInset={false}>
      <View className="h-16 justify-center">
        <Text className="font-bold text-2xl text-ink">Progress</Text>
      </View>

      <View className="flex-row gap-2" accessibilityRole="tablist">
        {RANGES.map((r) => (
          <Pressable
            key={r.key}
            onPress={() => setRange(r.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: range === r.key }}
            className={cn("rounded-full border px-3.5 py-1.5", range === r.key ? "border-lime bg-lime" : "border-line bg-card")}
          >
            <Text className={cn("font-semibold text-sm", range === r.key ? "text-charcoal" : "text-ink")}>{r.label}</Text>
          </Pressable>
        ))}
      </View>

      {empty ? (
        <View className="mt-4 items-center gap-2 rounded-card border border-line p-6">
          <Mascot mood="think" size={64} />
          <Text className="text-center font-semibold text-base text-ink">No scores yet</Text>
          <Text className="text-center font-regular text-sm text-muted">
            Finish a practice task and your band trend and weak spots show up here.
          </Text>
        </View>
      ) : (
        <View className="mt-4 gap-3 rounded-card border border-line p-4">
          <View className="flex-row items-end">
            <View className="flex-1">
              <Text className="font-regular text-xs text-muted">Average · {list.length} graded</Text>
              <Text className="font-bold text-2xl text-ink">
                {avg === null ? "–" : avg.toFixed(1)}
                {change != null && change !== 0 ? (
                  <Text className={cn("font-medium text-sm", change > 0 ? "text-lime-text" : "text-muted")}>
                    {"  "}
                    {change > 0 ? "+" : ""}
                    {change.toFixed(1)} in {rangeLabel}
                  </Text>
                ) : null}
              </Text>
            </View>
            <Text className="font-regular text-xs text-muted">Target {target.toFixed(1)}</Text>
          </View>
          {trend.length > 0 ? <TrendChart bands={trend} target={target} /> : null}
        </View>
      )}

      {!empty ? (
        <>
          <Head title="Skills" />
          <ListCard>
            {MODULES.map((m, i) => {
              const b = latest(m);
              return (
                <View
                  key={m}
                  className={cn("min-h-14 flex-row items-center gap-3 px-3.5 py-3", i < MODULES.length - 1 && "border-b border-line")}
                  accessible
                  accessibilityLabel={`${MODULE[m].label}: ${b === undefined ? "not tried yet" : `band ${b.toFixed(1)} of ${target.toFixed(1)}`}`}
                >
                  <IconChip icon={MODULE[m].icon} tone={MODULE[m].tone} size={36} />
                  <View className="flex-1">
                    <Text className="font-semibold text-[15px] text-ink">{MODULE[m].label}</Text>
                    {b === undefined ? (
                      <Text className="font-regular text-[13px] text-muted">Not tried yet</Text>
                    ) : (
                      <View className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-field">
                        <View className="h-full rounded-full bg-lime" style={{ width: `${Math.round(Math.min(1, b / target) * 100)}%` }} />
                      </View>
                    )}
                  </View>
                  <Text className="w-10 text-right font-bold text-base text-ink">{b === undefined ? "–" : b.toFixed(1)}</Text>
                </View>
              );
            })}
          </ListCard>
        </>
      ) : null}

      {weaknesses.data && weaknesses.data.length > 0 ? (
        <>
          <Head title="Weak spots to fix" />
          <ListCard>
            {weaknesses.data.map((w, i, arr) => {
              // With only a couple of answers a percentage ("0%") reads like a final score,
              // so show the raw count and call it an early sign until there's more data.
              const early = w.total_attempts < EARLY_SIGN_MIN;
              const right = Math.round((w.accuracy_percent / 100) * w.total_attempts);
              return (
                <ListRow
                  key={w.skill_tag}
                  icon="locate-outline"
                  tone="orange"
                  title={tagLabel(w.skill_tag)}
                  subtitle={early ? `${right} of ${w.total_attempts} right · early sign` : `${Math.round(w.accuracy_percent)}% right`}
                  right={
                    <View className="rounded-full bg-lime px-3 py-1.5">
                      <Text className="font-semibold text-xs text-charcoal">Drill</Text>
                    </View>
                  }
                  onPress={() => router.push({ pathname: "/drills", params: { tag: w.skill_tag } })}
                  last={i === arr.length - 1}
                />
              );
            })}
          </ListCard>
        </>
      ) : null}

      {list.length > 0 ? (
        <>
          <Head title="History" />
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
                right={<Text className="font-bold text-base text-ink">{a.overall_band.toFixed(1)}</Text>}
              />
            ))}
          </ListCard>
        </>
      ) : null}
    </Screen>
  );
}
