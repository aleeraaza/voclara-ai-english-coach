// Edit the onboarding goals from Profile: why IELTS, test type, target band, the minimum in
// each skill, exam date and daily time.
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Button, Chip, IconButton, Notice, PageTitle, Screen, SectionLabel, SelectCard } from "@/components/ui";
import { MINIMUM_BANDS, type Purpose, PURPOSES, TARGET_BANDS } from "@/lib/goals";
import { type DailyMinutes, daysUntil, isoDateFromToday, type TestType, useProfile, useUpdateProfile } from "@/lib/profile";

const OFFSETS = [30, 60, 90, 120];

export default function EditGoal() {
  const { t } = useTranslation();
  const { data: profile } = useProfile();
  const update = useUpdateProfile();
  const [purpose, setPurpose] = useState<Purpose | null>(profile?.purpose ?? null);
  const [testType, setTestType] = useState<TestType>(profile?.test_type ?? "academic");
  const [band, setBand] = useState(profile?.target_band ?? 7);
  const [minimum, setMinimum] = useState<number | null>(profile?.skill_minimum ?? null);
  const [examDate, setExamDate] = useState<string | null>(profile?.exam_date ?? null);
  const [minutes, setMinutes] = useState<DailyMinutes>(profile?.daily_minutes ?? 45);
  const examIn = daysUntil(examDate);

  function chooseBand(b: number) {
    setBand(b);
    if (minimum != null && minimum > b) setMinimum(b);
  }

  function save() {
    update.mutate(
      { purpose, test_type: testType, target_band: band, skill_minimum: minimum, exam_date: examDate, daily_minutes: minutes },
      { onSuccess: () => router.back() },
    );
  }

  return (
    <Screen
      width="form"
      footer={
        <View className="gap-2">
          {update.isError ? <Notice text={t("editGoal.saveError")} /> : null}
          <Button label={t("editGoal.save")} onPress={save} loading={update.isPending} />
        </View>
      }
    >
      <View className="h-16 flex-row items-center">
        <IconButton icon="arrow-back" label={t("editGoal.back")} onPress={() => router.back()} />
      </View>
      <View className="gap-6">
        <PageTitle title={t("editGoal.title")} />
        <View className="gap-3">
          <SectionLabel label={t("editGoal.why")} />
          <View className="flex-row flex-wrap gap-2">
            {PURPOSES.map((p) => (
              <Chip key={p} label={t(`onboarding.purpose.${p}`)} selected={purpose === p} onPress={() => setPurpose(p)} />
            ))}
          </View>
        </View>
        <View className="gap-3">
          <SectionLabel label={t("editGoal.testType")} />
          <SelectCard label={t("onboarding.academic")} sublabel={t("editGoal.academicSub")} selected={testType === "academic"} onPress={() => setTestType("academic")} icon="school-outline" />
          <SelectCard label={t("onboarding.general")} sublabel={t("editGoal.generalSub")} selected={testType === "general"} onPress={() => setTestType("general")} icon="airplane-outline" />
        </View>
        <View className="gap-3">
          <SectionLabel label={t("editGoal.target")} />
          <View className="flex-row flex-wrap gap-2">
            {TARGET_BANDS.map((b) => (
              <Chip key={b} label={b === 8 ? "8.0+" : b.toFixed(1)} selected={band === b} onPress={() => chooseBand(b)} />
            ))}
          </View>
        </View>
        <View className="gap-3">
          <SectionLabel label={t("editGoal.minimum")} />
          <View className="flex-row flex-wrap gap-2">
            <Chip label={t("onboarding.noMinimum")} selected={minimum === null} onPress={() => setMinimum(null)} />
            {MINIMUM_BANDS.filter((m) => m <= band).map((m) => (
              <Chip key={m} label={m.toFixed(1)} selected={minimum === m} onPress={() => setMinimum(m)} />
            ))}
          </View>
        </View>
        <View className="gap-3">
          <SectionLabel label={examIn !== null ? t("editGoal.examDateIn", { count: examIn }) : t("editGoal.examDate")} />
          <View className="flex-row flex-wrap gap-2">
            {OFFSETS.map((d) => (
              <Chip key={d} label={t("editGoal.inDays", { count: d })} selected={examDate === isoDateFromToday(d)} onPress={() => setExamDate(isoDateFromToday(d))} />
            ))}
            <Chip label={t("editGoal.notBooked")} selected={examDate === null} onPress={() => setExamDate(null)} />
          </View>
        </View>
        <View className="gap-3">
          <SectionLabel label={t("editGoal.daily")} />
          <View className="flex-row flex-wrap gap-2">
            {([20, 45, 60] as DailyMinutes[]).map((m) => (
              <Chip key={m} label={m === 60 ? t("editGoal.minutes60") : t("editGoal.minutes", { count: m })} selected={minutes === m} onPress={() => setMinutes(m)} />
            ))}
          </View>
        </View>
      </View>
    </Screen>
  );
}
