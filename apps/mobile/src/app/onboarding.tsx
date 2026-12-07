// Flow 1: Smart Onboarding, in three steps. 1: the goal on one screen (test, date, target
// band, what worries you). 2: the quick check of all four skills and its result (the first
// real value, before any more forms). 3: the daily plan (time, explanation language,
// reminder). Goals are saved to the users table at the end.
import DateTimePicker from "@react-native-community/datetimepicker";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { BackHandler, Platform, Pressable, Text, View } from "react-native";

import { Grid } from "@/components/layout";
import { Mascot } from "@/components/Mascot";
import { Button, IconButton, type IconName, LinkButton, ListCard, ListRow, Notice, Screen, SelectCard } from "@/components/ui";
import { Analysing } from "@/features/placement/Analysing";
import { MiniSpeaking, type MiniRecording } from "@/features/placement/MiniSpeaking";
import { MiniWriting } from "@/features/placement/MiniWriting";
import { QuickCheck } from "@/features/placement/QuickCheck";
import { ResultReveal } from "@/features/placement/ResultReveal";
import type { PlacementResult } from "@/lib/placement";
import { useRefreshAfterPlacement } from "@/lib/placement";
import {
  type DailyMinutes,
  daysUntil,
  type ExplanationLang,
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

/** Screens in order. "check" to "result" are the quick level check (all four skills). */
type Step = "goal" | "intro" | "check" | "write" | "speak" | "analysing" | "result" | "plan";
/** Steps inside the quick check: Android back does nothing there (it would restart the check). */
const IN_CHECK: Step[] = ["check", "write", "speak", "analysing", "result"];

const BANDS = [6.0, 6.5, 7.0, 7.5, 8.0];
/** Quick picks for students who haven't booked yet. */
const EXAM_MONTHS = [1, 2, 3, 4];
const SKILLS: { value: FocusSkill; label: string }[] = [
  { value: "speaking", label: "Speaking" },
  { value: "writing", label: "Writing" },
  { value: "reading", label: "Reading" },
  { value: "listening", label: "Listening" },
];

const CHECK_PARTS: { icon: IconName; label: string; sub: string }[] = [
  { icon: "headset-outline", label: "Listening", sub: "5 questions, each clip plays once" },
  { icon: "book-outline", label: "Reading", sub: "5 short passages and sentences" },
  { icon: "create-outline", label: "Writing", sub: "One short paragraph" },
  { icon: "mic-outline", label: "Speaking", sub: "3 short questions, answer out loud" },
];

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** Back arrow, a 3-part progress bar and "1/3": the header of every onboarding step. */
function StepHeader({ step, onBack }: { step: 1 | 2 | 3; onBack?: () => void }) {
  return (
    <View className="h-14 flex-row items-center gap-3">
      {onBack ? <IconButton icon="arrow-back" label="Back" onPress={onBack} /> : <View className="w-2" />}
      <View className="flex-1 flex-row gap-1.5" accessibilityLabel={`Step ${step} of 3`}>
        {[1, 2, 3].map((n) => (
          <View key={n} className={cn("h-1.5 flex-1 rounded-full", n <= step ? "bg-lime" : "bg-field")} />
        ))}
      </View>
      <Text className="font-medium text-sm text-muted">{step}/3</Text>
    </View>
  );
}

/** A compact option (band chip, worry checkbox, test type) with a thin border. */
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
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      className={cn(
        "h-12 flex-row items-center gap-2.5 rounded-xl border-[1.5px] px-3 active:opacity-80",
        // Centred chips share a row equally. Grid cells stack in a column, where flex-1
        // would squash the option's height, so those keep their own height.
        center && "flex-1 justify-center px-0",
        selected ? "border-ink bg-lime/15" : "border-line bg-card",
      )}
    >
      {center ? null : role === "checkbox" ? (
        <View className={cn("h-5 w-5 items-center justify-center rounded-md border-[1.5px]", selected ? "border-ink bg-ink" : "border-muted")}>
          {selected ? <Ionicons name="checkmark" size={14} color={colors.surface} /> : null}
        </View>
      ) : (
        <View className={cn("h-5 w-5 rounded-full", selected ? "border-[6px] border-ink" : "border-[1.5px] border-muted")} />
      )}
      <Text className={cn("text-[15px] text-ink", selected ? "font-semibold" : "font-medium")} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function Question({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="gap-2.5">
      <Text className="font-semibold text-[15px] text-ink">{label}</Text>
      {children}
    </View>
  );
}

export default function Onboarding() {
  const userId = useAuthStore((s) => s.session?.user.id);
  const profile = useProfile();
  const update = useUpdateProfile();
  const refreshAfterPlacement = useRefreshAfterPlacement();
  const { colors } = useAppTheme();
  const [step, setStep] = useState<Step>("goal");
  const [placement, setPlacement] = useState<PlacementResult | null>(null);
  const [essay, setEssay] = useState<string | null>(null);
  const [recording, setRecording] = useState<MiniRecording[] | null>(null);
  const [aiWeak, setAiWeak] = useState<string[]>([]);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [testType, setTestType] = useState<TestType>("academic");
  const [band, setBand] = useState(7.0);
  // PRD: defaults to +60 days if the exam isn't booked.
  const [examDate, setExamDate] = useState(isoDateFromToday(60));
  const [showPicker, setShowPicker] = useState(false);
  const [worries, setWorries] = useState<FocusSkill[]>([]);
  const [minutes, setMinutes] = useState<DailyMinutes>(20);
  const [lang, setLang] = useState<ExplanationLang>("en");
  // A daily nudge is the cheapest way to keep a streak. The permission prompt only
  // appears when they tap "Start my plan".
  const [remind, setRemind] = useState(remindersSupported);

  function onBack() {
    if (step === "plan") setStep(placement ? "result" : "intro");
    else if (step === "intro") setStep("goal");
  }

  // Android's back button steps back through the steps instead of closing the app.
  // Inside the quick check it does nothing: going back would restart it.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (step === "goal") return false;
      if (!IN_CHECK.includes(step)) onBack();
      return true;
    });
    return () => sub.remove();
  });

  function finish() {
    // Fire and forget: a refused permission just leaves reminders off (Profile can retry).
    if (remind) void setReminder("20:00");
    if (userId && worries.length) void saveFocusSkills(userId, worries);
    update.mutate({
      test_type: testType,
      target_band: band,
      exam_date: examDate,
      daily_minutes: minutes,
      explanation_lang: lang,
      onboarded_at: new Date().toISOString(),
    });
    // The root layout opens Home once the profile shows onboarded_at.
  }

  if (step === "check") {
    return (
      <QuickCheck
        onSkip={() => setStep("plan")}
        onDone={(r) => {
          setPlacement(r);
          refreshAfterPlacement();
          setStep("write");
        }}
      />
    );
  }
  if (step === "write") {
    return (
      <MiniWriting
        onDone={(text) => {
          setEssay(text);
          setStep("speak");
        }}
        onSkip={() => setStep("speak")}
      />
    );
  }
  if (step === "speak") {
    return (
      <MiniSpeaking
        onDone={(r) => {
          setRecording(r);
          setStep("analysing");
        }}
        onSkip={() => setStep("analysing")}
      />
    );
  }
  if (step === "analysing") {
    return (
      <Analysing
        essay={essay}
        recordings={recording}
        onDone={(ai, note) => {
          if (ai && placement) {
            setPlacement({ ...placement, skills: { ...placement.skills, ...ai.skills } });
            setAiWeak(ai.weak_tags);
          }
          setAiNote(note);
          refreshAfterPlacement();
          setStep("result");
        }}
      />
    );
  }
  if (step === "result" && placement) {
    return (
      <ResultReveal
        result={placement}
        target={band}
        examDate={examDate}
        weakTags={[...aiWeak, ...placement.weak_tags]}
        note={aiNote}
        referralCode={profile.data?.referral_code}
        onContinue={() => setStep("plan")}
      />
    );
  }

  if (step === "intro" || step === "result") {
    return (
      <Screen
        width="form"
        footer={
          <View className="gap-1">
            <Button label="Let's go" onPress={() => setStep("check")} />
            <View className="items-center">
              <LinkButton label="Skip for now" tone="muted" onPress={() => setStep("plan")} />
            </View>
          </View>
        }
      >
        <StepHeader step={2} onBack={onBack} />
        <View className="mt-4 gap-6">
          <View className="flex-row items-center gap-4">
            <Mascot mood="listen" size={56} />
            <View className="flex-1">
              <Text className="font-bold text-2xl text-ink">Find your starting band</Text>
              <Text className="font-regular text-sm text-muted">About 10 minutes · all 4 skills</Text>
            </View>
          </View>
          <ListCard>
            {CHECK_PARTS.map((p) => (
              <ListRow key={p.label} icon={p.icon} title={p.label} subtitle={p.sub} />
            ))}
          </ListCard>
          <Text className="font-regular text-sm text-muted">
            You get a band for each skill and your 2 weakest spots. Turn your sound on and find a quiet spot. Skip any part and
            we will measure it later.
          </Text>
        </View>
      </Screen>
    );
  }

  if (step === "plan") {
    return (
      <Screen
        width="form"
        footer={
          <View className="gap-3">
            {update.isError ? <Notice text="Couldn't save your goals. Check your connection and try again." /> : null}
            <Button label="Start my plan" onPress={finish} loading={update.isPending} />
          </View>
        }
      >
        <StepHeader step={3} onBack={onBack} />
        <View className="mt-4 gap-6">
          <View className="gap-1">
            <Text className="font-bold text-2xl text-ink">Your daily plan</Text>
            <Text className="font-regular text-sm text-muted">Home gives you 3 tasks a day from your weak spots.</Text>
          </View>
          <Question label="Time each day">
            <SelectCard icon="cafe-outline" label="20 minutes" sublabel="A drill and one practice task" selected={minutes === 20} onPress={() => setMinutes(20)} />
            <SelectCard icon="book-outline" label="45 minutes" sublabel="The full daily plan" selected={minutes === 45} onPress={() => setMinutes(45)} />
            <SelectCard icon="rocket-outline" label="60+ minutes" sublabel="Daily plan plus extra practice" selected={minutes === 60} onPress={() => setMinutes(60)} />
          </Question>
          <Question label="Explanations">
            <Grid columns={2}>
              <Choice label="Simple English" selected={lang === "en"} onPress={() => setLang("en")} />
              <Choice label="+ Urdu/Hindi" selected={lang === "ur_hi"} onPress={() => setLang("ur_hi")} />
            </Grid>
            <Text className="font-regular text-xs text-muted">Questions stay in English, like the real test.</Text>
          </Question>
          {remindersSupported ? (
            <SelectCard
              role="checkbox"
              icon="notifications-outline"
              label="Remind me daily at 8 PM"
              sublabel="Change the time in Profile"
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
    <Screen width="form" footer={<Button label="Next" onPress={() => setStep("intro")} />}>
      <StepHeader step={1} />
      <View className="mt-4 gap-6">
        <View className="gap-1">
          <Text className="font-bold text-2xl text-ink">{firstName ? `Hi ${firstName}, what's your goal?` : "Your IELTS goal"}</Text>
          <Text className="font-regular text-sm text-muted">We build your practice around it. Change it any time.</Text>
        </View>

        <Question label="Which test?">
          <Grid columns={2}>
            <Choice label="Academic" selected={testType === "academic"} onPress={() => setTestType("academic")} />
            <Choice label="General Training" selected={testType === "general"} onPress={() => setTestType("general")} />
          </Grid>
        </Question>

        <Question label="When is your test?">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Exam date ${formatDate(examDate)}. Change`}
            disabled={Platform.OS === "web"}
            onPress={() => setShowPicker(true)}
            className="h-12 flex-row items-center gap-3 rounded-xl bg-field px-3.5 active:opacity-80"
          >
            <Ionicons name="calendar-outline" size={18} color={colors.muted} />
            <Text className="flex-1 font-medium text-[15px] text-ink">{formatDate(examDate)}</Text>
            <Text className="font-regular text-sm text-muted">in {daysUntil(examDate) ?? 0} days</Text>
          </Pressable>
          <View className="flex-row gap-2">
            {EXAM_MONTHS.map((m) => (
              <Choice key={m} center label={`${m} mo`} selected={pickedMonth === m} onPress={() => setExamDate(isoDateFromToday(m * 30))} />
            ))}
          </View>
          <Text className="font-regular text-xs text-muted">Not booked? Pick roughly when you are aiming for.</Text>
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

        <Question label="Target band">
          <View className="flex-row gap-2">
            {BANDS.map((b) => (
              <Choice key={b} center label={b === 8 ? "8.0+" : b.toFixed(1)} selected={band === b} onPress={() => setBand(b)} />
            ))}
          </View>
        </Question>

        <Question label="What worries you most?">
          <Grid columns={2}>
            {SKILLS.map((s) => (
              <Choice
                key={s.value}
                role="checkbox"
                label={s.label}
                selected={worries.includes(s.value)}
                onPress={() => setWorries((w) => (w.includes(s.value) ? w.filter((x) => x !== s.value) : [...w, s.value]))}
              />
            ))}
          </Grid>
        </Question>
      </View>
    </Screen>
  );
}
