// Edit the onboarding goals from Profile: test type, target band, exam date, daily time.
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Button, IconButton, Notice, PageTitle, Screen, SectionLabel, SelectCard } from "@/components/ui";
import { type DailyMinutes, daysUntil, isoDateFromToday, type TestType, useProfile, useUpdateProfile } from "@/lib/profile";
import { cn } from "@/lib/utils";

const BANDS = [6.0, 6.5, 7.0, 7.5, 8.0];
const OFFSETS = [30, 60, 90, 120];

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      className={cn("rounded-full border-2 px-4 py-2", selected ? "border-brand bg-brand-soft" : "border-transparent bg-field")}
    >
      <Text className={cn("font-bold text-sm", selected ? "text-charcoal" : "text-ink")}>{label}</Text>
    </Pressable>
  );
}

export default function EditGoal() {
  const { data: profile } = useProfile();
  const update = useUpdateProfile();
  const [testType, setTestType] = useState<TestType>(profile?.test_type ?? "academic");
  const [band, setBand] = useState(profile?.target_band ?? 7);
  const [examDate, setExamDate] = useState<string | null>(profile?.exam_date ?? null);
  const [minutes, setMinutes] = useState<DailyMinutes>(profile?.daily_minutes ?? 45);
  const examIn = daysUntil(examDate);

  function save() {
    update.mutate(
      { test_type: testType, target_band: band, exam_date: examDate, daily_minutes: minutes },
      { onSuccess: () => router.back() },
    );
  }

  return (
    <Screen
      width="form"
      footer={
        <View className="gap-2">
          {update.isError ? <Notice text="Couldn't save. Check your connection and try again." /> : null}
          <Button label="Save goal" onPress={save} loading={update.isPending} />
        </View>
      }
    >
      <View className="h-16 flex-row items-center">
        <IconButton icon="arrow-back" label="Back" onPress={() => router.back()} />
      </View>
      <View className="gap-6">
        <PageTitle title="My IELTS goal" />
        <View className="gap-3">
          <SectionLabel label="Test type" />
          <SelectCard label="Academic" sublabel="University and professional registration" selected={testType === "academic"} onPress={() => setTestType("academic")} icon="school-outline" />
          <SelectCard label="General Training" sublabel="Work and migration" selected={testType === "general"} onPress={() => setTestType("general")} icon="airplane-outline" />
        </View>
        <View className="gap-3">
          <SectionLabel label="Target band" />
          <View className="flex-row flex-wrap gap-2">
            {BANDS.map((b) => (
              <Chip key={b} label={b === 8 ? "8.0+" : b.toFixed(1)} selected={band === b} onPress={() => setBand(b)} />
            ))}
          </View>
        </View>
        <View className="gap-3">
          <SectionLabel label={`Exam date${examIn !== null ? ` (in ${examIn} days)` : ""}`} />
          <View className="flex-row flex-wrap gap-2">
            {OFFSETS.map((d) => (
              <Chip key={d} label={`In ${d} days`} selected={examDate === isoDateFromToday(d)} onPress={() => setExamDate(isoDateFromToday(d))} />
            ))}
            <Chip label="Not booked" selected={examDate === null} onPress={() => setExamDate(null)} />
          </View>
        </View>
        <View className="gap-3">
          <SectionLabel label="Daily study time" />
          <View className="flex-row flex-wrap gap-2">
            {([20, 45, 60] as DailyMinutes[]).map((m) => (
              <Chip key={m} label={m === 60 ? "60+ min" : `${m} min`} selected={minutes === m} onPress={() => setMinutes(m)} />
            ))}
          </View>
        </View>
      </View>
    </Screen>
  );
}
