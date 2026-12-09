// Practice (Bento design, screen 13). The four skills as white tiles (your recent band, or
// what's left), the weakest skill outlined in blue, a black tile for the full mock test,
// then quick drills and a way back to your last mistakes.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Grid, useBreakpoint } from "@/components/layout";
import { type IconName, IconChip, ListCard, ListRow, PageTitle, Screen, SectionLabel, Tag, Tile } from "@/components/ui";
import { formatSkill, skillBands } from "@/lib/bands";
import { type Module, useModuleCounts, useRecentAttempts } from "@/lib/practice";
import { useProfile } from "@/lib/profile";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

const SKILLS: { module: Module; icon: IconName }[] = [
  { module: "listening", icon: "headset-outline" },
  { module: "reading", icon: "book-outline" },
  { module: "writing", icon: "create-outline" },
  { module: "speaking", icon: "chatbubble-outline" },
];

export default function Practice() {
  const { t } = useTranslation();
  const counts = useModuleCounts();
  const { data: profile } = useProfile();
  const recent = useRecentAttempts(40);
  const { isTablet } = useBreakpoint();
  const { colors } = useAppTheme();
  const pro = profile?.plan_status === "pro";
  const attempts = recent.data ?? [];
  const lastObjective = attempts.find((a) => a.module === "reading" || a.module === "listening");
  const chevron = <Ionicons name="chevron-forward" size={18} color={colors.muted} />;

  // Drills never count towards a band (lib/bands.ts).
  const skills = skillBands(attempts);
  const measured = SKILLS.filter((s) => skills[s.module]);
  // The weakest measured skill gets the blue outline (only once two skills have a band).
  const weakest = measured.length > 1 ? [...measured].sort((a, b) => skills[a.module]!.band - skills[b.module]!.band)[0].module : null;

  function caption(m: Module) {
    const s = skills[m];
    const band = s ? formatSkill(s) : null;
    if (m === "writing" || m === "speaking") {
      // Pro writing is unlimited; speaking always uses checks (Pro tops them up to 20).
      const left =
        pro && m === "writing"
          ? t("practice.unlimited")
          : t("practice.checksLeft", { count: (m === "writing" ? profile?.writing_credits : profile?.speaking_credits) ?? 0 });
      return band != null ? `${band} · ${left}` : t("practice.aiMarked", { left });
    }
    const n = counts.data?.[m];
    const sets = n === undefined ? "" : m === "listening" ? t("practice.tests", { count: n }) : t("practice.passages", { count: n });
    return band != null ? `${band}${m === weakest ? ` · ${t("practice.weakest")}` : sets ? ` · ${sets}` : ""}` : sets || " ";
  }

  return (
    <Screen bottomInset={false}>
      <View className="px-1 pb-4 pt-2">
        <PageTitle title={t("practice.title")} subtitle={t("practice.subtitle")} />
      </View>

      <View className="gap-3">
        <Grid columns={isTablet ? 4 : 2}>
          {SKILLS.map((s) => {
            const focus = s.module === weakest;
            return (
              <Tile
                key={s.module}
                onPress={() => router.push({ pathname: "/sets/[module]", params: { module: s.module } })}
                label={`${t(`skills.${s.module}`)}. ${caption(s.module)}`}
                className={cn("gap-3.5 border-2", focus ? "border-brand" : "border-transparent")}
              >
                <IconChip icon={s.icon} tone={focus ? "brand" : "neutral"} size={40} />
                <View className="gap-0.5">
                  <Text className="font-semibold text-[16px] text-ink">{t(`skills.${s.module}`)}</Text>
                  <Text className={cn("font-regular text-caption", focus ? "text-brand-text" : "text-muted")} numberOfLines={1}>
                    {caption(s.module)}
                  </Text>
                </View>
              </Tile>
            );
          })}
        </Grid>

        <Tile tone="dark" onPress={() => router.push("/mock")} label={`${t("practice.mockCaption")}. ${t("practice.mockTitle")}`} className="flex-row items-center gap-3">
          <View className="flex-1 gap-0.5">
            <Text className="font-regular text-xs text-white/70">{t("practice.mockCaption")}</Text>
            <Text className="font-semibold text-[18px] text-white">{t("practice.mockTitle")}</Text>
            <Text className="font-regular text-xs text-white/70">{t("practice.mockSub")}</Text>
          </View>
          {pro ? (
            <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
          ) : (
            <View className="rounded-full bg-white/15 px-3 py-1.5">
              <Text className="font-semibold text-xs text-white">{t("common.pro")}</Text>
            </View>
          )}
        </Tile>

        <SectionLabel label={t("practice.more")} />
        <ListCard>
          <ListRow
            icon="school-outline"
            tone="brand"
            title={t("practice.learn")}
            subtitle={t("practice.learnSub")}
            right={chevron}
            onPress={() => router.push("/learn")}
          />
          <ListRow
            icon="flash-outline"
            tone="brand"
            title={t("practice.drills")}
            subtitle={t("practice.drillsSub")}
            right={chevron}
            onPress={() => router.push("/drills")}
          />
          <ListRow
            icon="speedometer-outline"
            title={profile?.diagnostic_completed_at ? t("practice.bandCheckResults") : t("practice.bandCheck")}
            subtitle={t("practice.bandCheckSub")}
            right={profile?.diagnostic_completed_at ? chevron : <Tag label={t("common.free")} tone="brand" />}
            onPress={() => router.push("/band-check")}
          />
          <ListRow
            icon="refresh-outline"
            title={t("practice.mistakes")}
            subtitle={lastObjective ? t("practice.mistakesSub") : t("practice.mistakesEmpty")}
            right={lastObjective ? chevron : undefined}
            onPress={lastObjective ? () => router.push({ pathname: "/review/[id]", params: { id: lastObjective.id } }) : undefined}
            last
          />
        </ListCard>

        {counts.isError ? (
          <Text className="px-1 font-regular text-sm text-danger">{t("practice.loadError")}</Text>
        ) : null}
      </View>
    </Screen>
  );
}
