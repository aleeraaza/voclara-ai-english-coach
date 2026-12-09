// Practice (Bento design, screen 13). The four skills as white tiles (your recent band, or
// what's left), the weakest skill outlined in blue, a black tile for the full mock test,
// then quick drills and a way back to your last mistakes.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Text, View } from "react-native";

import { Grid, useBreakpoint } from "@/components/layout";
import { type IconName, IconChip, ListCard, ListRow, PageTitle, Screen, SectionLabel, Tag, Tile } from "@/components/ui";
import { officialBand } from "@/lib/placement";
import { type AttemptSummary, type Module, useModuleCounts, useRecentAttempts } from "@/lib/practice";
import { useProfile } from "@/lib/profile";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

const SKILLS: { module: Module; title: string; icon: IconName }[] = [
  { module: "listening", title: "Listening", icon: "headset-outline" },
  { module: "reading", title: "Reading", icon: "book-outline" },
  { module: "writing", title: "Writing", icon: "create-outline" },
  { module: "speaking", title: "Speaking", icon: "chatbubble-outline" },
];

/** Average of the last 3 bands in a skill, rounded the IELTS way. */
function recentBand(attempts: AttemptSummary[], m: Module): number | null {
  const bands = attempts.filter((a) => a.module === m).slice(0, 3).map((a) => a.overall_band);
  return bands.length ? officialBand(bands) : null;
}

export default function Practice() {
  const counts = useModuleCounts();
  const { data: profile } = useProfile();
  const recent = useRecentAttempts(40);
  const { isTablet } = useBreakpoint();
  const { colors } = useAppTheme();
  const pro = profile?.plan_status === "pro";
  const attempts = recent.data ?? [];
  const lastObjective = attempts.find((a) => a.module === "reading" || a.module === "listening");
  const chevron = <Ionicons name="chevron-forward" size={18} color={colors.muted} />;

  const bands = Object.fromEntries(SKILLS.map((s) => [s.module, recentBand(attempts, s.module)])) as Record<Module, number | null>;
  const measured = SKILLS.filter((s) => bands[s.module] != null);
  // The weakest measured skill gets the blue outline (only once two skills have a band).
  const weakest = measured.length > 1 ? measured.sort((a, b) => (bands[a.module] ?? 0) - (bands[b.module] ?? 0))[0].module : null;

  function caption(m: Module) {
    const band = bands[m];
    if (m === "writing" || m === "speaking") {
      const left = pro ? "unlimited" : `${(m === "writing" ? profile?.writing_credits : profile?.speaking_credits) ?? 0} checks left`;
      return band != null ? `${band.toFixed(1)} · ${left}` : `AI marked · ${left}`;
    }
    const n = counts.data?.[m];
    const sets = n === undefined ? "" : `${n} ${m === "listening" ? "tests" : "passages"}`;
    return band != null ? `${band.toFixed(1)}${m === weakest ? " · weakest" : sets ? ` · ${sets}` : ""}` : sets || " ";
  }

  return (
    <Screen bottomInset={false}>
      <View className="px-1 pb-4 pt-2">
        <PageTitle title="Practice" subtitle="Exam tasks, marked with proof" />
      </View>

      <View className="gap-3">
        <Grid columns={isTablet ? 4 : 2}>
          {SKILLS.map((s) => {
            const focus = s.module === weakest;
            return (
              <Tile
                key={s.module}
                onPress={() => router.push({ pathname: "/sets/[module]", params: { module: s.module } })}
                label={`${s.title}. ${caption(s.module)}`}
                className={cn("gap-3.5 border-2", focus ? "border-brand" : "border-transparent")}
              >
                <IconChip icon={s.icon} tone={focus ? "brand" : "neutral"} size={40} />
                <View className="gap-0.5">
                  <Text className="font-semibold text-[16px] text-ink">{s.title}</Text>
                  <Text className={cn("font-regular text-caption", focus ? "text-brand-text" : "text-muted")} numberOfLines={1}>
                    {caption(s.module)}
                  </Text>
                </View>
              </Tile>
            );
          })}
        </Grid>

        <Tile tone="dark" onPress={() => router.push("/mock")} label="Full mock test. All 4 skills, real timing." className="flex-row items-center gap-3">
          <View className="flex-1 gap-0.5">
            <Text className="font-regular text-xs text-white/70">Full mock test</Text>
            <Text className="font-semibold text-[18px] text-white">All 4 skills, real timing</Text>
            <Text className="font-regular text-xs text-white/70">About 2 h 45 min · full report</Text>
          </View>
          {pro ? (
            <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
          ) : (
            <View className="rounded-full bg-white/15 px-3 py-1.5">
              <Text className="font-semibold text-xs text-white">Pro</Text>
            </View>
          )}
        </Tile>

        <SectionLabel label="More practice" />
        <ListCard>
          <ListRow
            icon="flash-outline"
            tone="brand"
            title="Quick drills"
            subtitle="5-minute fixes for your weak spots"
            right={chevron}
            onPress={() => router.push("/drills")}
          />
          <ListRow
            icon="speedometer-outline"
            title={profile?.diagnostic_completed_at ? "Band check results" : "Free band check"}
            subtitle="All 4 skills in about 15 minutes"
            right={profile?.diagnostic_completed_at ? chevron : <Tag label="Free" tone="brand" />}
            onPress={() => router.push("/band-check")}
          />
          <ListRow
            icon="refresh-outline"
            title="Recent mistakes"
            subtitle={lastObjective ? "Review your last Listening or Reading test" : "Take a Listening or Reading test first"}
            right={lastObjective ? chevron : undefined}
            onPress={lastObjective ? () => router.push({ pathname: "/review/[id]", params: { id: lastObjective.id } }) : undefined}
            last
          />
        </ListCard>

        {counts.isError ? (
          <Text className="px-1 font-regular text-sm text-danger">Couldn&apos;t load practice sets. Check your connection.</Text>
        ) : null}
      </View>
    </Screen>
  );
}
