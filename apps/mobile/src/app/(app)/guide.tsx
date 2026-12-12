// Test-day guide (PREMIUM_PLAN.md 5.10): what to expect on the day, for computer or paper.
// General advice only, said with "usually" where centres differ; the test centre's own email
// always wins. Opened from Profile and the study plan.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { Button, Card, IconChip, PageTitle, Screen, Segmented, TopBar } from "@/components/ui";
import { daysUntil, useProfile } from "@/lib/profile";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

type Format = "computer" | "paper";
type IconName = React.ComponentProps<typeof Ionicons>["name"];

function Bullets({ items }: { items: string[] }) {
  const { colors } = useAppTheme();
  return (
    <View className="gap-2.5">
      {items.map((text) => (
        <View key={text} className="flex-row gap-2.5">
          <Ionicons name="checkmark-circle" size={18} color={colors.accentText} style={{ marginTop: 2 }} />
          <Text className="flex-1 font-regular text-body text-ink">{text}</Text>
        </View>
      ))}
    </View>
  );
}

function Section({ icon, title, children }: { icon: IconName; title: string; children: React.ReactNode }) {
  return (
    <Card tone="soft" className="gap-3">
      <View className="flex-row items-center gap-3">
        <IconChip icon={icon} tone="brand" size={36} />
        <Text className="flex-1 font-semibold text-body text-ink" accessibilityRole="header">
          {title}
        </Text>
      </View>
      {children}
    </Card>
  );
}

export default function TestDayGuide() {
  const { t } = useTranslation();
  const { data: profile } = useProfile();
  const [format, setFormat] = useState<Format>("computer");
  // Read the date once (render must stay pure).
  const [today] = useState(() => new Date());
  const days = daysUntil(profile?.exam_date ?? null, today);
  const pick = (computer: string, paper: string) => (format === "computer" ? computer : paper);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/profile"));

  const timing: { name: string; time: string; note: string }[] = [
    { name: t("testDay.listening"), time: t("testDay.listeningTime"), note: pick(t("testDay.listeningComputer"), t("testDay.listeningPaper")) },
    { name: t("testDay.reading"), time: t("testDay.readingTime"), note: pick(t("testDay.readingComputer"), t("testDay.readingPaper")) },
    { name: t("testDay.writing"), time: t("testDay.writingTime"), note: t("testDay.writingNote") },
    { name: t("testDay.speaking"), time: t("testDay.speakingTime"), note: t("testDay.speakingNote") },
  ];

  return (
    <Screen width="form" tone="paper" footer={<Button label={t("testDay.mock")} onPress={() => router.push("/mock")} />}>
      <TopBar onBack={back} />
      <View className="gap-4 pt-2">
        <View className="items-center gap-3">
          <Mascot mood="wave" size={80} />
          <PageTitle center title={t("testDay.title")} subtitle={t("testDay.subtitle")} />
          <Text className="text-center font-semibold text-body text-brand-text">
            {days === null ? t("testDay.noDate") : days === 0 ? t("testDay.today") : t("testDay.inDays", { count: days })}
          </Text>
        </View>

        <Segmented
          options={[
            { value: "computer", label: t("testDay.computer") },
            { value: "paper", label: t("testDay.paper") },
          ]}
          value={format}
          onChange={setFormat}
        />
        <Text className="px-1 font-regular text-caption text-muted">
          {pick(t("testDay.formatComputer"), t("testDay.formatPaper"))} {t("testDay.formatSame")}
        </Text>

        <Section icon="calendar-outline" title={t("testDay.weekTitle")}>
          <Bullets items={[t("testDay.week1"), t("testDay.week2"), t("testDay.week3"), t("testDay.week4")]} />
        </Section>

        <Section icon="id-card-outline" title={t("testDay.bringTitle")}>
          <Bullets items={[t("testDay.bring1"), t("testDay.bring2"), t("testDay.bring3"), pick(t("testDay.bringComputer"), t("testDay.bringPaper"))]} />
        </Section>

        <Section icon="time-outline" title={t("testDay.timingTitle")}>
          <View>
            {timing.map((row, i) => (
              <View key={row.name} className={cn("gap-0.5 py-3", i < timing.length - 1 && "border-b border-line")}>
                <View className="flex-row items-baseline justify-between">
                  <Text className="font-semibold text-body text-ink">{row.name}</Text>
                  <Text className="font-semibold text-body text-brand-text">{row.time}</Text>
                </View>
                <Text className="font-regular text-caption text-muted">{row.note}</Text>
              </View>
            ))}
          </View>
          <Text className="font-regular text-caption text-ink">{t("testDay.together")}</Text>
        </Section>

        <Section icon="shield-checkmark-outline" title={t("testDay.rulesTitle")}>
          <Bullets items={[t("testDay.rules1"), t("testDay.rules2"), t("testDay.rules3"), pick(t("testDay.rulesComputer"), t("testDay.rulesPaper"))]} />
        </Section>

        <Section icon="mic-outline" title={t("testDay.speakTitle")}>
          <Bullets items={[t("testDay.speak1"), t("testDay.speak2"), t("testDay.speak3"), t("testDay.speak4")]} />
        </Section>

        <Section icon="ribbon-outline" title={t("testDay.resultsTitle")}>
          <Bullets items={[pick(t("testDay.resultsComputer"), t("testDay.resultsPaper")), t("testDay.results2"), t("testDay.results3")]} />
        </Section>

        <View className="gap-2 rounded-card bg-brand-soft p-4">
          <Text className="font-regular text-caption text-brand-text">{t("testDay.centreWins")}</Text>
          <Text className="font-regular text-caption text-brand-text">{t("testDay.notLinked")}</Text>
        </View>
      </View>
    </Screen>
  );
}
