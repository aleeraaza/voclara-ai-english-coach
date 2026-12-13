// Flow 1: Onboarding (docs/ONBOARDING_PLAN.md). Five short steps, about 90 seconds:
//   1 why    why they're taking IELTS (suggests the test type)
//   2 test   Academic / General / not sure, the date, and last scores if they've sat it
//   3 target the overall band and an optional minimum in each skill
//   4 feel   how each skill feels (skipped when all four last scores are in)
//   5 plan   a summary of what we'll do, time each day and a reminder time
// Every answer changes something: the server orders the plan by last scores and feelings
// (skill_gap_order), 20 minutes a day picks short practice, the minimum is flagged on Home.
// The level is measured by the free band check on Home, not here.
import DateTimePicker from "@react-native-community/datetimepicker";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BackHandler, Platform, Pressable, Text, View } from "react-native";

import { BandStepper, Choice, Question } from "@/components/goalParts";
import { Button, IconButton, Notice, Screen, SelectCard } from "@/components/ui";
import {
  CONFIDENCE,
  compactScores,
  hasAllScores,
  MINIMUM_BANDS,
  overallFromScores,
  type Purpose,
  PURPOSES,
  type SkillConfidence,
  type SkillScores,
  SKILLS,
  startingSkill,
  stepBand,
  suggestedTestType,
  TARGET_BANDS,
} from "@/lib/goals";
import { type DailyMinutes, daysUntil, isoDateFromToday, type TestType, useProfile, useUpdateProfile } from "@/lib/profile";
import { REMINDER_TIMES, type ReminderTime, reminderLabel, remindersSupported, setReminder } from "@/lib/reminders";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

type Step = "why" | "test" | "target" | "feel" | "plan";

/** Quick picks for students who haven't booked yet. */
const EXAM_MONTHS = [1, 2, 3, 4];
const PURPOSE_ICON = { study: "school-outline", work: "briefcase-outline", migration: "airplane-outline", general: "chatbubbles-outline" } as const;
const REMINDER_CHOICES = REMINDER_TIMES.filter((r): r is Exclude<ReminderTime, "off"> => r !== "off");

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** Back arrow, the step bar and "2/5": the header of every onboarding step. */
function StepHeader({ step, total, onBack }: { step: number; total: number; onBack?: () => void }) {
  const { t } = useTranslation();
  return (
    <View className="h-14 flex-row items-center gap-3">
      {onBack ? <IconButton icon="arrow-back" label={t("onboarding.back")} onPress={onBack} /> : <View className="w-2" />}
      <View className="flex-1 flex-row gap-1.5" accessibilityLabel={t("onboarding.stepOf", { step, total })}>
        {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
          <View key={n} className={cn("h-1.5 flex-1 rounded-full", n <= step ? "bg-brand" : "bg-field")} />
        ))}
      </View>
      <Text className="font-medium text-sm text-muted">
        {step}/{total}
      </Text>
    </View>
  );
}

function Heading({ title, sub }: { title: string; sub: string }) {
  return (
    <View className="gap-1">
      <Text className="font-bold text-title text-ink">{title}</Text>
      <Text className="font-regular text-sm text-muted">{sub}</Text>
    </View>
  );
}

/** Centred chips in rows of `per`; empty cells keep a short last row's chips the same width. */
function ChipRows({ per, children }: { per: number; children: React.ReactNode[] }) {
  const rows: React.ReactNode[][] = [];
  for (let i = 0; i < children.length; i += per) rows.push(children.slice(i, i + per));
  return (
    <View className="gap-2">
      {rows.map((row, r) => (
        <View key={r} className="flex-row gap-2">
          {row}
          {Array.from({ length: per - row.length }, (_, i) => (
            <View key={`pad-${i}`} className="flex-1" />
          ))}
        </View>
      ))}
    </View>
  );
}

/** One line of the plan summary: an icon and a sentence. */
function SummaryLine({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>["name"]; text: string }) {
  const { colors } = useAppTheme();
  return (
    <View className="flex-row items-start gap-3">
      <Ionicons name={icon} size={18} color={colors.accentText} style={{ marginTop: 1 }} />
      <Text className="flex-1 font-medium text-[15px] leading-snug text-ink">{text}</Text>
    </View>
  );
}

export default function Onboarding() {
  const { t } = useTranslation();
  const profile = useProfile();
  const update = useUpdateProfile();
  const { colors } = useAppTheme();

  const [step, setStep] = useState<Step>("why");
  const [purpose, setPurpose] = useState<Purpose | null>(null);
  const [testType, setTestType] = useState<TestType | "unsure">("academic");
  // PRD: defaults to +60 days if the exam isn't booked; null = no date yet.
  const [examDate, setExamDate] = useState<string | null>(isoDateFromToday(60));
  const [showPicker, setShowPicker] = useState(false);
  const [takenBefore, setTakenBefore] = useState(false);
  const [scores, setScores] = useState<SkillScores>({});
  const [band, setBand] = useState(7.0);
  const [minimum, setMinimum] = useState<number | null>(null);
  const [feel, setFeel] = useState<SkillConfidence>({});
  const [minutes, setMinutes] = useState<DailyMinutes>(20);
  // A daily nudge is the cheapest way to keep a streak. The system prompt only appears
  // when they tap "Start my plan", after the line that says it's coming.
  const [remind, setRemind] = useState<ReminderTime>(remindersSupported ? "20:00" : "off");

  const lastScores = takenBefore ? scores : {};
  const steps: Step[] = hasAllScores(lastScores) ? ["why", "test", "target", "plan"] : ["why", "test", "target", "feel", "plan"];
  const index = steps.indexOf(step);
  const prevStep = index > 0 ? steps[index - 1] : null;
  const goBack = prevStep ? () => setStep(prevStep) : undefined;
  const goNext = () => setStep(steps[index + 1]);

  // Android's back button goes back a step instead of closing the app (on the first step
  // there's no handler, so it closes as usual).
  useEffect(() => {
    if (!prevStep) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setStep(prevStep);
      return true;
    });
    return () => sub.remove();
  }, [prevStep]);

  function choosePurpose(p: Purpose) {
    setPurpose(p);
    // Pre-select the usual test; "work" and "just improving" leave the choice as it is.
    const suggested = suggestedTestType(p);
    if (suggested) setTestType(suggested);
  }

  function chooseBand(b: number) {
    setBand(b);
    // A minimum above the target makes no sense.
    if (minimum != null && minimum > b) setMinimum(b);
  }

  // "Not sure" starts with the usual test for their reason, else Academic.
  const savedTestType: TestType = testType === "unsure" ? (purpose && suggestedTestType(purpose)) || "academic" : testType;

  function finish() {
    // Fire and forget: a refused permission just leaves reminders off (Profile can retry).
    if (remind !== "off") void setReminder(remind);
    update.mutate({
      purpose,
      test_type: savedTestType,
      target_band: band,
      skill_minimum: minimum,
      exam_date: examDate,
      prev_scores: compactScores(lastScores),
      // Retakers skip the feelings step; don't keep answers from a path they backed out of.
      skill_confidence: steps.includes("feel") ? feel : {},
      daily_minutes: minutes,
      onboarded_at: new Date().toISOString(),
    });
    // The root layout opens Home once the profile shows onboarded_at.
  }

  const header = <StepHeader step={index + 1} total={steps.length} onBack={goBack} />;

  if (step === "why") {
    const firstName = profile.data?.full_name?.split(" ")[0];
    return (
      <Screen tone="paper" width="form" footer={<Button label={t("onboarding.next")} onPress={goNext} disabled={!purpose} />}>
        {header}
        <View className="mt-4 gap-6">
          <Heading title={firstName ? t("onboarding.hiWhy", { name: firstName }) : t("onboarding.whyTitle")} sub={t("onboarding.whySub")} />
          <View className="gap-2.5">
            {PURPOSES.map((p) => (
              <SelectCard
                key={p}
                icon={PURPOSE_ICON[p]}
                label={t(`onboarding.purpose.${p}`)}
                sublabel={t(`onboarding.purpose.${p}Sub`)}
                selected={purpose === p}
                onPress={() => choosePurpose(p)}
              />
            ))}
          </View>
        </View>
      </Screen>
    );
  }

  if (step === "test") {
    const pickedMonth = EXAM_MONTHS.find((m) => isoDateFromToday(m * 30) === examDate);
    const testHint =
      testType === "unsure"
        ? t("onboarding.hintNotSure", { test: savedTestType === "general" ? t("onboarding.general") : t("onboarding.academic") })
        : testType === "academic"
          ? t("onboarding.hintAcademic")
          : t("onboarding.hintGeneral");
    const overall = overallFromScores(scores);
    return (
      <Screen tone="paper" width="form" footer={<Button label={t("onboarding.next")} onPress={goNext} />}>
        {header}
        <View className="mt-4 gap-6">
          <Heading title={t("onboarding.testTitle")} sub={t("onboarding.testSub")} />

          <Question label={t("onboarding.whichTest")} hint={testHint}>
            <View className="flex-row gap-2">
              <Choice center label={t("onboarding.academic")} selected={testType === "academic"} onPress={() => setTestType("academic")} />
              <Choice center label={t("onboarding.general")} selected={testType === "general"} onPress={() => setTestType("general")} />
              <Choice center label={t("onboarding.notSure")} selected={testType === "unsure"} onPress={() => setTestType("unsure")} />
            </View>
          </Question>

          <Question label={t("onboarding.whenTest")} hint={t("onboarding.notBooked")}>
            {examDate ? (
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
            ) : null}
            <View className="flex-row gap-2">
              {EXAM_MONTHS.map((m) => (
                <Choice key={m} center label={t("onboarding.months", { count: m })} selected={pickedMonth === m} onPress={() => setExamDate(isoDateFromToday(m * 30))} />
              ))}
            </View>
            <Choice label={t("onboarding.noDate")} selected={examDate === null} onPress={() => setExamDate(null)} />
            {showPicker && examDate ? (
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

          <Question label={t("onboarding.takenBefore")}>
            <View className="flex-row gap-2">
              <Choice center label={t("onboarding.yes")} selected={takenBefore} onPress={() => setTakenBefore(true)} />
              <Choice center label={t("onboarding.no")} selected={!takenBefore} onPress={() => setTakenBefore(false)} />
            </View>
          </Question>

          {takenBefore ? (
            <Question label={t("onboarding.lastScores")} hint={t("onboarding.lastScoresHint")}>
              {SKILLS.map((s) => (
                <BandStepper
                  key={s}
                  label={t(`skills.${s}`)}
                  value={scores[s]}
                  lowerLabel={t("onboarding.lower", { skill: t(`skills.${s}`) })}
                  raiseLabel={t("onboarding.raise", { skill: t(`skills.${s}`) })}
                  onStep={(dir) => setScores((prev) => ({ ...prev, [s]: stepBand(prev[s], dir) }))}
                />
              ))}
              {overall != null ? <Text className="font-semibold text-sm text-ink">{t("onboarding.lastOverall", { band: overall.toFixed(1) })}</Text> : null}
            </Question>
          ) : null}
        </View>
      </Screen>
    );
  }

  if (step === "target") {
    const minimums = MINIMUM_BANDS.filter((m) => m <= band);
    return (
      <Screen tone="paper" width="form" footer={<Button label={t("onboarding.next")} onPress={goNext} />}>
        {header}
        <View className="mt-4 gap-6">
          <Heading title={t("onboarding.targetTitle")} sub={t("onboarding.targetSub")} />
          <Question label={t("onboarding.target")}>
            <ChipRows per={3}>
              {TARGET_BANDS.map((b) => (
                <Choice key={b} center label={b === 8 ? "8.0+" : b.toFixed(1)} selected={band === b} onPress={() => chooseBand(b)} />
              ))}
            </ChipRows>
          </Question>
          <Question label={t("onboarding.minimum")} hint={t("onboarding.minimumHint")}>
            <ChipRows per={4}>
              {[
                <Choice key="none" center label={t("onboarding.noMinimum")} selected={minimum === null} onPress={() => setMinimum(null)} />,
                ...minimums.map((m) => <Choice key={m} center label={m.toFixed(1)} selected={minimum === m} onPress={() => setMinimum(m)} />),
              ]}
            </ChipRows>
          </Question>
        </View>
      </Screen>
    );
  }

  if (step === "feel") {
    return (
      <Screen tone="paper" width="form" footer={<Button label={t("onboarding.next")} onPress={goNext} />}>
        {header}
        <View className="mt-4 gap-6">
          <Heading title={t("onboarding.feelTitle")} sub={t("onboarding.feelSub")} />
          {SKILLS.map((s) => (
            <View key={s} className="gap-2" accessibilityRole="radiogroup" accessibilityLabel={t(`skills.${s}`)}>
              <Text className="font-semibold text-[15px] text-ink">{t(`skills.${s}`)}</Text>
              <View className="flex-row gap-2">
                {CONFIDENCE.map((c) => (
                  <Choice
                    key={c}
                    center
                    label={t(`onboarding.feel.${c}`)}
                    a11yLabel={t("onboarding.feelA11y", { skill: t(`skills.${s}`), level: t(`onboarding.feel.${c}`) })}
                    selected={feel[s] === c}
                    onPress={() => setFeel((prev) => ({ ...prev, [s]: c }))}
                  />
                ))}
              </View>
            </View>
          ))}
        </View>
      </Screen>
    );
  }

  // Step 5: the plan. The summary says what the answers do; nothing here is a promise of
  // a score.
  const examIn = daysUntil(examDate);
  const overall = overallFromScores(lastScores);
  const start = startingSkill(lastScores, steps.includes("feel") ? feel : {});
  return (
    <Screen
      tone="paper"
      width="form"
      footer={
        <View className="gap-3">
          {update.isError ? <Notice text={t("onboarding.saveError")} /> : null}
          <Button label={t("onboarding.start")} onPress={finish} loading={update.isPending} />
        </View>
      }
    >
      {header}
      <View className="mt-4 gap-6">
        <Heading title={t("onboarding.planTitle")} sub={t("onboarding.planSub")} />
        <View className="gap-3 rounded-card bg-brand-soft p-4">
          <SummaryLine
            icon="calendar-outline"
            text={`${t("onboarding.sumTest", { test: savedTestType === "general" ? t("onboarding.general") : t("onboarding.academic") })} · ${
              examIn === null ? t("onboarding.sumNoExam") : t("onboarding.sumExamIn", { count: examIn })
            }`}
          />
          <SummaryLine
            icon="flag-outline"
            text={
              minimum != null
                ? t("onboarding.sumTargetMin", { band: band.toFixed(1), min: minimum.toFixed(1) })
                : t("onboarding.sumTarget", { band: band.toFixed(1) })
            }
          />
          {overall != null ? <SummaryLine icon="time-outline" text={t("onboarding.sumLast", { band: overall.toFixed(1) })} /> : null}
          <SummaryLine icon="flash-outline" text={start ? t("onboarding.sumStart", { skill: t(`skills.${start}`) }) : t("onboarding.sumNoStart")} />
          <SummaryLine icon="stats-chart-outline" text={t("onboarding.sumBandCheck")} />
        </View>

        <Question label={t("onboarding.timeEachDay")}>
          <SelectCard icon="cafe-outline" label={t("onboarding.min20")} sublabel={t("onboarding.min20Sub")} selected={minutes === 20} onPress={() => setMinutes(20)} />
          <SelectCard icon="book-outline" label={t("onboarding.min45")} sublabel={t("onboarding.min45Sub")} selected={minutes === 45} onPress={() => setMinutes(45)} />
          <SelectCard icon="rocket-outline" label={t("onboarding.min60")} sublabel={t("onboarding.min60Sub")} selected={minutes === 60} onPress={() => setMinutes(60)} />
        </Question>

        {remindersSupported ? (
          <Question label={t("onboarding.remind")} hint={t("onboarding.remindSub")}>
            <ChipRows per={3}>
              {[
                ...REMINDER_CHOICES.map((r) => <Choice key={r} center label={reminderLabel(r)} selected={remind === r} onPress={() => setRemind(r)} />),
                <Choice key="off" center label={t("onboarding.remindOff")} selected={remind === "off"} onPress={() => setRemind("off")} />,
              ]}
            </ChipRows>
          </Question>
        ) : null}
      </View>
    </Screen>
  );
}
