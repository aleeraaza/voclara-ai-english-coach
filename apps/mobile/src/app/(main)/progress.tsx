// Progress (Bento design, screen 25). A range switch, one trend tile (average band, change
// over the range, the target as a dashed line), a row per skill with its own small trend,
// the weak spots with a drill button, and the history.
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import Svg, { Polyline } from "react-native-svg";

import { Mascot } from "@/components/Mascot";
import { SkeletonTile } from "@/components/Skeleton";
import { TrendChart } from "@/components/TrendChart";
import { type IconName, ListCard, ListRow, PageTitle, Screen, SectionLabel, Segmented, Tag } from "@/components/ui";
import { type AttemptSummary, type Module, MODULES, useRecentAttempts, useWeaknesses } from "@/lib/practice";
import { useProfile } from "@/lib/profile";
import { EARLY_SIGN_MIN } from "@/lib/taskReason";
import { tagLabel } from "@/lib/tags";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";

const ICON: Record<Module, IconName> = {
  listening: "headset-outline",
  reading: "book-outline",
  writing: "create-outline",
  speaking: "chatbubble-outline",
};
const RANGES = [
  { value: "7", label: "progress.days7", days: 7 },
  { value: "30", label: "progress.days30", days: 30 },
  { value: "all", label: "progress.allTime", days: 100000 },
] as const;
type Range = (typeof RANGES)[number]["value"];

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** A tiny line of the last few bands in one skill (oldest on the left). */
function Sparkline({ bands, focus }: { bands: number[]; focus: boolean }) {
  if (bands.length < 2) return <View style={{ width: 72 }} />;
  const lo = Math.min(...bands) - 0.5;
  const hi = Math.max(...bands) + 0.5;
  const pts = bands.map((b, i) => `${(i / (bands.length - 1)) * 68 + 2},${24 - ((b - lo) / (hi - lo)) * 20}`).join(" ");
  return (
    <Svg width={72} height={28} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Polyline points={pts} fill="none" stroke={focus ? brand.blue : brand.charcoal} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function skillBands(all: AttemptSummary[], m: Module) {
  return all
    .filter((a) => a.module === m)
    .slice(0, 6)
    .map((a) => a.overall_band)
    .reverse();
}

export default function Progress() {
  const { t } = useTranslation();
  const attempts = useRecentAttempts(200);
  const weaknesses = useWeaknesses(3);
  const { data: profile } = useProfile();
  const [range, setRange] = useState<Range>("30");
  const days = RANGES.find((r) => r.value === range)!.days;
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
  const rangeLabel = t(RANGES.find((r) => r.value === range)!.label).toLowerCase();
  const measured = MODULES.filter((m) => latest(m) !== undefined);
  const weakest = measured.length > 1 ? [...measured].sort((a, b) => (latest(a) ?? 0) - (latest(b) ?? 0))[0] : null;

  return (
    <Screen bottomInset={false}>
      <View className="px-1 pb-4 pt-2">
        <PageTitle title={t("progress.title")} subtitle={t("progress.subtitle")} />
      </View>

      <View className="gap-3">
        <Segmented options={RANGES.map(({ value, label }) => ({ value, label: t(label) }))} value={range} onChange={setRange} />

        {attempts.isPending ? (
          <SkeletonTile className="h-[230px]" lines={3} />
        ) : empty ? (
          <View className="items-center gap-2 rounded-card bg-card p-6">
            <Mascot mood="think" size={64} />
            <Text className="text-center font-semibold text-base text-ink">{t("progress.emptyTitle")}</Text>
            <Text className="text-center font-regular text-sm text-muted">{t("progress.emptyBody")}</Text>
          </View>
        ) : (
          <View className="gap-3 rounded-card bg-card p-4">
            <View className="flex-row items-end">
              <View className="flex-1">
                <Text className="font-regular text-caption text-muted">{t("progress.average", { count: list.length })}</Text>
                <Text className="font-bold text-[40px] leading-[44px] text-ink">{avg === null ? "–" : avg.toFixed(1)}</Text>
              </View>
              <View className="items-end gap-1 pb-1">
                {change != null && change !== 0 ? (
                  <Tag label={t("progress.change", { change: `${change > 0 ? "+" : ""}${change.toFixed(1)}`, range: rangeLabel })} tone={change > 0 ? "success" : "neutral"} />
                ) : null}
                <Text className="font-regular text-xs text-muted">{t("common.target", { band: target.toFixed(1) })}</Text>
              </View>
            </View>
            {trend.length > 0 ? <TrendChart bands={trend} target={target} /> : null}
          </View>
        )}

        {!empty ? (
          <>
            <SectionLabel label={t("progress.skills")} />
            <ListCard>
              {MODULES.map((m, i) => {
                const b = latest(m);
                const focus = m === weakest;
                return (
                  <View
                    key={m}
                    className={cn("min-h-[58px] flex-row items-center gap-3 px-4 py-3", i < MODULES.length - 1 && "border-b border-line")}
                    accessible
                    accessibilityLabel={
                      b === undefined
                        ? t("progress.skillLabelEmpty", { skill: t(`skills.${m}`) })
                        : t("progress.skillLabel", { skill: t(`skills.${m}`), band: b.toFixed(1), target: target.toFixed(1) })
                    }
                  >
                    <View className="flex-1">
                      <Text className={cn("font-semibold text-[15px]", focus ? "text-brand-text" : "text-ink")}>{t(`skills.${m}`)}</Text>
                      {b === undefined ? <Text className="font-regular text-[13px] text-muted">{t("progress.notTried")}</Text> : null}
                    </View>
                    <Sparkline bands={skillBands(all, m)} focus={focus} />
                    <Text className={cn("w-9 text-right font-bold text-base", focus ? "text-brand-text" : "text-ink")}>
                      {b === undefined ? "–" : b.toFixed(1)}
                    </Text>
                  </View>
                );
              })}
            </ListCard>
          </>
        ) : null}

        {weaknesses.data && weaknesses.data.length > 0 ? (
          <>
            <SectionLabel label={t("progress.weakSpots")} />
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
                    tone={i === 0 ? "brand" : "neutral"}
                    title={tagLabel(w.skill_tag)}
                    subtitle={early ? t("progress.earlySign", { right, total: w.total_attempts }) : t("progress.percentRight", { percent: Math.round(w.accuracy_percent) })}
                    right={<Tag label={t("progress.drill")} tone="brand" />}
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
            <SectionLabel label={t("progress.history")} />
            <ListCard>
              {list.slice(0, 30).map((a, i, arr) => (
                <ListRow
                  key={a.id}
                  icon={ICON[a.module]}
                  title={t(`skills.${a.module}`)}
                  subtitle={shortDate(a.created_at)}
                  last={i === arr.length - 1}
                  onPress={() => router.push({ pathname: "/review/[id]", params: { id: a.id } })}
                  right={<Text className="font-bold text-base text-ink">{a.overall_band.toFixed(1)}</Text>}
                />
              ))}
            </ListCard>
          </>
        ) : null}
      </View>
    </Screen>
  );
}
