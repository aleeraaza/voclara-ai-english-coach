// Screen 4: Practice Hub (PRD Screen 4). The four skills as outlined tiles (with your recent
// band and what's left), then one flat list: the full mock, drills, the band check and a
// review of your last mistakes.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { Grid, useBreakpoint } from "@/components/layout";
import { cx, type IconName, IconChip, ListCard, ListRow, Screen, type Tone } from "@/components/ui";
import { type AttemptSummary, type Module, useModuleCounts, useRecentAttempts } from "@/lib/practice";
import { useProfile } from "@/lib/profile";
import { officialBand } from "@/lib/placement";
import { useAppTheme } from "@/theme/useAppTheme";

const SKILLS: { module: Module; title: string; icon: IconName; tone: Tone }[] = [
  { module: "listening", title: "Listening", icon: "headset-outline", tone: "purple" },
  { module: "reading", title: "Reading", icon: "book-outline", tone: "lime" },
  { module: "writing", title: "Writing", icon: "create-outline", tone: "orange" },
  { module: "speaking", title: "Speaking", icon: "mic-outline", tone: "success" },
];

/** Average of the last 3 bands in a skill, rounded the IELTS way. */
function recentBand(attempts: AttemptSummary[], m: Module): number | null {
  const bands = attempts.filter((a) => a.module === m).slice(0, 3).map((a) => a.overall_band);
  return bands.length ? officialBand(bands) : null;
}

function Chip({ label, tone = "lime" }: { label: string; tone?: "lime" | "pro" }) {
  return (
    <View className={cx("rounded-full px-2.5 py-1", tone === "lime" ? "bg-lime" : "bg-inverse")}>
      <Text className={cx("font-semibold text-[11px]", tone === "lime" ? "text-charcoal" : "text-on-inverse")}>{label}</Text>
    </View>
  );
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

  function caption(m: Module, band: number | null) {
    if (m === "writing" || m === "speaking") {
      if (pro) return "Unlimited AI checks";
      const n = (m === "writing" ? profile?.writing_credits : profile?.speaking_credits) ?? 0;
      return `${n} AI check${n === 1 ? "" : "s"} left`;
    }
    const done = attempts.filter((a) => a.module === m).length;
    if (band != null) return `Avg ${band.toFixed(1)} · ${done} done`;
    const n = counts.data?.[m];
    return n === undefined ? " " : `${n} ${m === "listening" ? "tests" : "passages"}`;
  }

  return (
    <Screen bottomInset={false}>
      <View className="h-16 justify-center">
        <Text className="font-bold text-2xl text-ink">Practice</Text>
      </View>

      <Grid columns={isTablet ? 4 : 2}>
        {SKILLS.map((s) => {
          const band = recentBand(attempts, s.module);
          return (
            <Pressable
              key={s.module}
              onPress={() => router.push({ pathname: "/sets/[module]", params: { module: s.module } })}
              accessibilityRole="button"
              accessibilityLabel={`${s.title}. ${caption(s.module, band)}`}
              className="flex-1 gap-3 rounded-card border border-line bg-card p-3.5 active:opacity-80"
            >
              <IconChip icon={s.icon} tone={s.tone} size={36} />
              <View>
                <Text className="font-semibold text-[15px] text-ink">{s.title}</Text>
                <Text className="font-regular text-xs text-muted" numberOfLines={1}>
                  {caption(s.module, band)}
                </Text>
              </View>
              <View className="h-1 overflow-hidden rounded-full bg-field">
                <View className="h-full rounded-full bg-lime" style={{ width: `${band != null ? Math.round((band / 9) * 100) : 0}%` }} />
              </View>
            </Pressable>
          );
        })}
      </Grid>

      <Text className="mb-2.5 mt-6 font-semibold text-[17px] text-ink">Exam practice</Text>
      <ListCard>
        <ListRow
          icon="timer-outline"
          tone="orange"
          title="Full mock test"
          subtitle="All 4 skills in exam order"
          right={pro ? chevron : <Chip label="PRO" tone="pro" />}
          onPress={() => router.push("/mock")}
        />
        <ListRow
          icon="flash-outline"
          tone="lime"
          title="Micro drills"
          subtitle="5-minute fixes for your weak spots"
          right={chevron}
          onPress={() => router.push("/drills")}
        />
        <ListRow
          icon="speedometer-outline"
          tone="purple"
          title={profile?.diagnostic_completed_at ? "Band check results" : "Free band check"}
          subtitle="All 4 skills in about 15 minutes"
          right={profile?.diagnostic_completed_at ? chevron : <Chip label="Free" />}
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
        <Text className="mt-4 font-regular text-sm text-danger">Couldn&apos;t load practice sets. Check your connection.</Text>
      ) : null}
    </Screen>
  );
}
