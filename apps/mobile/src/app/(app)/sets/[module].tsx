// One skill's sets (Bento design, screen 14): a short line on how this skill is marked, a
// stats tile, your AI checks left (Writing, Speaking), filter chips, then one tile per set
// with Free / Pro / New labels or your best band. Writing can filter Academic or General.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { SkeletonTile } from "@/components/Skeleton";
import { Chip, PageTitle, Screen, Tag, Tile, TopBar } from "@/components/ui";
import { formatSkill, skillBands } from "@/lib/bands";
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
  writing: "Marked on all 4 criteria, with line-by-line fixes.",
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
    <View className="flex-1 gap-0.5">
      <Text className="font-regular text-xs text-muted">{label}</Text>
      <Text className="font-bold text-[20px] text-ink" numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

type Status = "all" | "new" | "done";
type Kind = "all" | "academic" | "general";

export default function SetList() {
  const { module: raw } = useLocalSearchParams<{ module: string }>();
  const module = (MODULES as string[]).includes(raw ?? "") ? (raw as Module) : "reading";
  const { colors } = useAppTheme();
  const { data: profile } = useProfile();
  const list = useTestList(module);
  const best = useBestBands();
  const recent = useRecentAttempts(40);
  const [kind, setKind] = useState<Kind>("all");
  const [status, setStatus] = useState<Status>("all");
  const pro = profile?.plan_status === "pro";
  const metered = module === "writing" || module === "speaking";
  const sets = (list.data ?? [])
    .filter((t) => kind === "all" || t.test_type === "both" || t.test_type === kind)
    .filter((t) => status === "all" || (status === "done") === !!best.data?.[t.id]);
  const mine = (recent.data ?? []).filter((a) => a.module === module);
  const skill = skillBands(recent.data ?? [])[module];
  const credits = (module === "writing" ? profile?.writing_credits : profile?.speaking_credits) ?? 0;

  return (
    <Screen width="form">
      <TopBar onBack={() => (router.canGoBack() ? router.back() : router.replace("/practice"))} />
      <View className="gap-3 pt-1">
        <View className="px-1 pb-1">
          <PageTitle title={MODULE_LABEL[module]} subtitle={ABOUT[module]} />
        </View>

        <View className="flex-row gap-2 rounded-card bg-card p-4">
          <Stat value={skill ? formatSkill(skill) : "–"} label="Recent band" />
          <Stat value={`${mine.length}`} label="Sets done" />
          <Stat value={lastPractised(mine[0]?.created_at)} label="Last practised" />
        </View>

        {metered ? (
          <View className="rounded-card bg-brand-soft p-4">
            <Text className="font-medium text-sm text-brand-text">
              {pro && module === "writing"
                ? "Unlimited AI marking with Pro."
                : module === "writing"
                  ? `${credits} free AI essay check${credits === 1 ? "" : "s"} left.`
                  : `${credits} AI speaking check${credits === 1 ? "" : "s"} left. One full test uses one.`}
            </Text>
          </View>
        ) : null}

        <View className="flex-row flex-wrap gap-2 pt-1">
          {module === "writing"
            ? (["all", "academic", "general"] as const).map((f) => (
                <Chip key={f} label={f === "all" ? "All" : f === "academic" ? "Academic" : "General"} selected={kind === f} onPress={() => setKind(f)} />
              ))
            : (["all", "new", "done"] as const).map((f) => (
                <Chip key={f} label={f === "all" ? "All" : f === "new" ? "New" : "Done"} selected={status === f} onPress={() => setStatus(f)} />
              ))}
        </View>

        {list.isPending ? [0, 1, 2].map((i) => <SkeletonTile key={i} />) : null}
        {list.isError ? <Text className="px-1 font-regular text-sm text-danger">Couldn&apos;t load sets. Check your connection.</Text> : null}
        {list.isSuccess && !sets.length ? <Text className="px-1 font-regular text-sm text-muted">Nothing here yet.</Text> : null}

        {sets.map((t) => {
          const locked = !pro && !metered && !t.is_free;
          const b = best.data?.[t.id];
          const minutes = t.time_limit_seconds ? ` · ${Math.round(t.time_limit_seconds / 60)} min` : "";
          const level = t.difficulty.charAt(0).toUpperCase() + t.difficulty.slice(1);
          return (
            <Tile
              key={t.id}
              onPress={() => (locked ? router.push({ pathname: "/paywall", params: { from: "sets" } }) : router.push({ pathname: "/test/[id]", params: { id: t.id } }))}
              label={`${t.title}. ${locked ? "Pro" : b ? `Done, best ${b.best.toFixed(1)}` : `${level}${minutes}`}`}
              className={cn("gap-1.5", locked && "opacity-70")}
            >
              <View className="flex-row items-center gap-3">
                <Text className="flex-1 font-semibold text-[16px] text-ink" numberOfLines={2}>
                  {t.title}
                </Text>
                {locked ? (
                  <Ionicons name="lock-closed-outline" size={18} color={colors.muted} />
                ) : b ? (
                  <Text className="font-bold text-base text-ink">{b.best.toFixed(1)}</Text>
                ) : t.is_free && !pro && !metered ? (
                  <Tag label="Free" />
                ) : (
                  <Tag label="New" tone="brand" />
                )}
              </View>
              <Text className="font-regular text-caption text-muted">{locked ? `${level}${minutes} · Pro` : b ? "Done · tap to try again" : `${level}${minutes}`}</Text>
            </Tile>
          );
        })}
      </View>
    </Screen>
  );
}
