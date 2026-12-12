// Flow 1: Onboarding, in two steps. 1: the goal on one screen (test, date, target band, what
// worries you). 2: the daily plan (time, reminder). The level is measured once, by the free
// band check that Home offers first (band-check.tsx), not here as well.
// Goals are saved to the users table at the end.
import DateTimePicker from "@react-native-community/datetimepicker";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BackHandler, Platform, Pressable, Text, View } from "react-native";

import { Grid } from "@/components/layout";
import { Button, IconButton, Notice, Screen, SelectCard } from "@/components/ui";
import {
  type DailyMinutes,
  daysUntil,
  type FocusSkill,
  isoDateFromToday,
  saveFocusSkills,
  type TestType,
  useProfile,
  useUpdateProfile,
} from "@/lib/profile";
import { remindersSupported, setReminder } from "@/lib/reminders";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/useAuthStore";
import { useAppTheme } from "@/theme/useAppTheme";

/** Screens in order. */
type Step = "goal" | "plan";
const STEPS = 2;

const BANDS = [6.0, 6.5, 7.0, 7.5, 8.0];
/** Quick picks for students who haven't booked yet. */
const EXAM_MONTHS = [1, 2, 3, 4];
const SKILLS: FocusSkill[] = ["speaking", "writing", "reading", "listening"];

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** Back arrow, a 2-part progress bar and "1/2": the header of every onboarding step. */
function StepHeader({ step, onBack }: { step: number; onBack?: () => void }) {
  const { t } = useTranslation();
  return (
    <View className="h-14 flex-row items-center gap-3">
      {onBack ? <IconButton icon="arrow-back" label={t("onboarding.back")} onPress={onBack} /> : <View className="w-2" />}
      <View className="flex-1 flex-row gap-1.5" accessibilityLabel={t("onboarding.stepOf", { step, total: STEPS })}>
        {Array.from({ length: STEPS }, (_, i) => i + 1).map((n) => (
          <View key={n} className={cn("h-1.5 flex-1 rounded-full", n <= step ? "bg-brand" : "bg-field")} />
        ))}
      </View>
      <Text className="font-medium text-sm text-muted">
        {step}/{STEPS}
      </Text>
    </View>
  );
}

/** A compact option (band chip, worry checkbox, test type): grey, blue when chosen. */
function Choice({
  label,
  selected,
  onPress,
  role = "radio",
  center = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  role?: "radio" | "checkbox";
  center?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      className={cn(
        "h-[52px] flex-row items-center gap-2.5 rounded-option border-2 px-3.5 active:opacity-80",
        // Centred chips share a row equally. Grid cells stack in a column, where flex-1
        // would squash the option's height, so those keep their own height.
        center && "flex-1 justify-center px-0",
        selected ? "border-brand bg-brand-soft" : "border-transparent bg-field",
      )}
    >
      {center ? null : role === "checkbox" ? (
        <View className={cn("h-5 w-5 items-center justify-center rounded-md border-2", selected ? "border-brand bg-brand" : "border-muted")}>
          {selected ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
        </View>
      ) : (
        <View className={cn("h-5 w-5 rounded-full", selected ? "border-[6px] border-brand" : "border-2 border-muted")} />
      )}
      <Text className={cn("shrink text-[15px] leading-tight text-ink", selected ? "font-semibold" : "font-medium")} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

function Question({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="gap-2.5">
      <Text className="font-semibold text-heading text-ink">{label}</Text>
      {children}
    </View>
  );
}

export default function Onboarding() {
  const { t } = useTranslation();
  const userId = useAuthStore((s) => s.session?.user.id);
  const profile = useProfile();
  const update = useUpdateProfile();
  const { colors } = useAppTheme();
  const [step, setStep] = useState<Step>("goal");
  const [testType, setTestType] = useState<TestType>("academic");
  const [band, setBand] = useState(7.0);
  // PRD: defaults to +60 days if the exam isn't booked.
  const [examDate, setExamDate] = useState(isoDateFromToday(60));
  const [showPicker, setShowPicker] = useState(false);
  const [worries, setWorries] = useState<FocusSkill[]>([]);
  const [minutes, setMinutes] = useState<DailyMinutes>(20);
  // A daily nudge is the cheapest way to keep a streak. The permission prompt only
  // appears when they tap "Start my plan".
  const [remind, setRemind] = useState(remindersSupported);

  const onBack = () => setStep("goal");

  // Android's back button goes back a step instead of closing the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (step === "goal") return false;
      setStep("goal");
      return true;
    });
    return () => sub.remove();
  }, [step]);

  function finish() {
    // Fire and forget: a refused permission just leaves reminders off (Profile can retry).
    if (remind) void setReminder("20:00");
    if (userId && worries.length) void saveFocusSkills(userId, worries);
    update.mutate({
      test_type: testType,
      target_band: band,
      exam_date: examDate,
      daily_minutes: minutes,
      onboarded_at: new Date().toISOString(),
    });
    // The root layout opens Home once the profile shows onboarded_at.
  }

  if (step === "plan") {
    return (
      <Screen tone="paper"
        width="form"
        footer={
          <View className="gap-3">
            {update.isError ? <Notice text={t("onboarding.saveError")} /> : null}
            <Button label={t("onboarding.start")} onPress={finish} loading={update.isPending} />
          </View>
        }
      >
        <StepHeader step={2} onBack={onBack} />
        <View className="mt-4 gap-6">
          <View className="gap-1">
            <Text className="font-bold text-title text-ink">{t("onboarding.planTitle")}</Text>
            <Text className="font-regular text-sm text-muted">{t("onboarding.planSub")}</Text>
          </View>
          <Question label={t("onboarding.timeEachDay")}>
            <SelectCard icon="cafe-outline" label={t("onboarding.min20")} sublabel={t("onboarding.min20Sub")} selected={minutes === 20} onPress={() => setMinutes(20)} />
            <SelectCard icon="book-outline" label={t("onboarding.min45")} sublabel={t("onboarding.min45Sub")} selected={minutes === 45} onPress={() => setMinutes(45)} />
            <SelectCard icon="rocket-outline" label={t("onboarding.min60")} sublabel={t("onboarding.min60Sub")} selected={minutes === 60} onPress={() => setMinutes(60)} />
          </Question>
          {remindersSupported ? (
            <SelectCard
              role="checkbox"
              icon="notifications-outline"
              label={t("onboarding.remind")}
              sublabel={t("onboarding.remindSub")}
              selected={remind}
              onPress={() => setRemind((r) => !r)}
            />
          ) : null}
        </View>
      </Screen>
    );
  }

  // Step 1: the goal, on one screen.
  const pickedMonth = EXAM_MONTHS.find((m) => isoDateFromToday(m * 30) === examDate);
  const firstName = profile.data?.full_name?.split(" ")[0];
  return (
    <Screen tone="paper" width="form" footer={<Button label={t("onboarding.next")} onPress={() => setStep("plan")} />}>
      <StepHeader step={1} />
      <View className="mt-4 gap-6">
        <View className="gap-1">
          <Text className="font-bold text-title text-ink">{firstName ? t("onboarding.hiGoal", { name: firstName }) : t("onboarding.goalTitle")}</Text>
          <Text className="font-regular text-sm text-muted">{t("onboarding.goalSub")}</Text>
        </View>

        <Question label={t("onboarding.whichTest")}>
          <Grid columns={2}>
            <Choice label={t("onboarding.academic")} selected={testType === "academic"} onPress={() => setTestType("academic")} />
            <Choice label={t("onboarding.general")} selected={testType === "general"} onPress={() => setTestType("general")} />
          </Grid>
        </Question>

        <Question label={t("onboarding.whenTest")}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("onboarding.examDateA11y", { date: formatDate(examDate) })}
            disabled={Platform.OS === "web"}
            onPress={() => setShowPicker(true)}
            className="h-[52px] flex-row items-center gap-3 rounded-field bg-field px-4 active:opacity-80"
          >
            <Ionicons name="calendar-outline" size={18} color={colors.muted} />
            <Text className="flex-1 font-medium text-[15px] text-ink">{formatDate(examDate)}</Text>
            <Text className="font-regular text-sm text-muted">{t("onboarding.inDays", { count: daysUntil(examDate) ?? 0 })}</Text>
          </Pressable>
          <View className="flex-row gap-2">
            {EXAM_MONTHS.map((m) => (
              <Choice key={m} center label={t("onboarding.months", { count: m })} selected={pickedMonth === m} onPress={() => setExamDate(isoDateFromToday(m * 30))} />
            ))}
          </View>
          <Text className="font-regular text-xs text-muted">{t("onboarding.notBooked")}</Text>
          {showPicker ? (
            <DateTimePicker
              value={new Date(`${examDate}T00:00:00`)}
              mode="date"
              minimumDate={new Date()}
              onChange={(event, date) => {
                setShowPicker(false);
                if (event.type === "set" && date) {
                  const pad = (n: number) => String(n).padStart(2, "0");
                  setExamDate(`${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`);
                }
              }}
            />
          ) : null}
        </Question>

        <Question label={t("onboarding.target")}>
          <View className="flex-row gap-2">
            {BANDS.map((b) => (
              <Choice key={b} center label={b === 8 ? "8.0+" : b.toFixed(1)} selected={band === b} onPress={() => setBand(b)} />
            ))}
          </View>
        </Question>

        <Question label={t("onboarding.worries")}>
          <Grid columns={2}>
            {SKILLS.map((skill) => (
              <Choice
                key={skill}
                role="checkbox"
                label={t(`skills.${skill}`)}
                selected={worries.includes(skill)}
                onPress={() => setWorries((w) => (w.includes(skill) ? w.filter((x) => x !== skill) : [...w, skill]))}
              />
            ))}
          </Grid>
        </Question>
      </View>
    </Screen>
  );
}
