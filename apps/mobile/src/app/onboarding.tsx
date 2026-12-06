// Flow 1: Smart Onboarding wizard (5 steps), saved to the users table.
import DateTimePicker from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Platform, Text, View } from "react-native";

import type { MascotMood } from "@/components/Mascot";
import { MascotSay } from "@/components/MascotSay";
import { Button, Notice, ProgressBar, Screen, SectionLabel, SelectCard, Tag, TopBar } from "@/components/ui";
import {
  type DailyMinutes,
  type ExplanationLang,
  isoDateFromToday,
  type TestType,
  useProfile,
  useUpdateProfile,
} from "@/lib/profile";

const STEPS = 5;

const BANDS = [
  { value: 6.0, label: "Band 6.0", sub: "Competent" },
  { value: 6.5, label: "Band 6.5", sub: "University standard" },
  { value: 7.0, label: "Band 7.0", sub: "Good user - most popular" },
  { value: 7.5, label: "Band 7.5", sub: "Very good" },
  { value: 8.0, label: "Band 8.0+", sub: "Immigration pro" },
];

const EXAM_OFFSETS = [30, 60, 90, 120];

type Reaction = { text: string; mood: MascotMood };

/** The mascot's face while it asks each question. */
const ASK_MOOD: MascotMood[] = ["wave", "think", "curious", "think", "listen"];

// What the mascot says back when the student picks an answer (the Duolingo-style reply).
const BAND_REACTION: Record<number, Reaction> = {
  6.0: { text: "6.0 is a solid start. Let's lock it in.", mood: "wave" },
  6.5: { text: "6.5 opens most university doors. Good choice.", mood: "wave" },
  7.0: { text: "Band 7 is the most popular goal. Let's get you there!", mood: "celebrate" },
  7.5: { text: "Very good! We'll aim high together.", mood: "fire" },
  8.0: { text: "Band 8+? Ambitious. I love it!", mood: "fire" },
};
const DATE_REACTION: Record<number, Reaction> = {
  30: { text: "30 days is close! I'll keep your plan tight and focused.", mood: "worried" },
  60: { text: "Two months. Plenty of time if we practise daily.", mood: "think" },
  90: { text: "Three months. Steady practice wins.", mood: "celebrate" },
  120: { text: "Lots of time. We'll build every skill properly.", mood: "celebrate" },
};
const MINUTES_REACTION: Record<DailyMinutes, Reaction> = {
  20: { text: "20 minutes a day adds up fast.", mood: "wave" },
  45: { text: "45 minutes: the full daily plan. Nice!", mood: "celebrate" },
  60: { text: "60+ minutes? You're serious. Let's go!", mood: "fire" },
};

const SECTION = ["Test type", "Target band", "Exam date", "Daily study time", "Explanation language"];

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

export default function Onboarding() {
  const profile = useProfile();
  const update = useUpdateProfile();
  const [step, setStep] = useState(0);
  const [testType, setTestType] = useState<TestType>("academic");
  const [band, setBand] = useState(7.0);
  // PRD: defaults to +60 days if the exam isn't booked.
  const [examDate, setExamDate] = useState(isoDateFromToday(60));
  const [showPicker, setShowPicker] = useState(false);
  const [minutes, setMinutes] = useState<DailyMinutes>(45);
  const [lang, setLang] = useState<ExplanationLang>("en");
  const [reaction, setReaction] = useState<Reaction | null>(null);

  function goTo(next: number) {
    setReaction(null);
    setStep(next);
  }

  const firstName = profile.data?.full_name?.split(" ")[0];

  const questions = [
    `${firstName ? `Hi ${firstName}! ` : ""}Which IELTS test are you taking?`,
    "What is your target IELTS band?",
    "When is your exam?",
    "How much time can you study each day?",
    "How should we explain things?",
  ];

  function onContinue() {
    if (step < STEPS - 1) {
      goTo(step + 1);
      return;
    }
    setReaction({ text: "All set! Building your plan...", mood: "celebrate" });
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

  return (
    <Screen width="form"
      footer={
        <View className="gap-3">
          {update.isError ? <Notice text="Couldn't save your goals. Check your connection and try again." /> : null}
          <Button
            label={step === STEPS - 1 ? "Finish" : "Continue"}
            icon={step === STEPS - 1 ? "checkmark-circle-outline" : "arrow-forward"}
            onPress={onContinue}
            loading={update.isPending}
          />
        </View>
      }
    >
      <TopBar
        onBack={step > 0 ? () => goTo(step - 1) : undefined}
        title="Your IELTS goal"
        right={<Tag tone="lime" label={`${step + 1} / ${STEPS}`} />}
      />
      <ProgressBar value={(step + 1) / STEPS} />

      <View className="mt-6">
        <MascotSay text={reaction?.text ?? questions[step]} mood={reaction?.mood ?? ASK_MOOD[step]} size={56} />
      </View>

      <View className="mt-6">
        <SectionLabel label={SECTION[step]} />
      </View>
      <View className="mt-3 gap-3">
        {step === 0 ? (
          <>
            <SelectCard
              icon="school-outline"
              label="Academic"
              sublabel="University admission, professional registration"
              selected={testType === "academic"}
              onPress={() => {
                setTestType("academic");
                setReaction({ text: "Academic it is. University, here we come!", mood: "celebrate" });
              }}
            />
            <SelectCard
              icon="airplane-outline"
              label="General Training"
              sublabel="Migration, PR, work visas"
              selected={testType === "general"}
              onPress={() => {
                setTestType("general");
                setReaction({ text: "General Training: perfect for work and migration.", mood: "wave" });
              }}
            />
          </>
        ) : null}

        {step === 1
          ? BANDS.map((b) => (
              <SelectCard
                key={b.value}
                label={b.label}
                sublabel={b.sub}
                selected={band === b.value}
                onPress={() => {
                  setBand(b.value);
                  setReaction(BAND_REACTION[b.value]);
                }}
              />
            ))
          : null}

        {step === 2 ? (
          <>
            {EXAM_OFFSETS.map((days) => {
              const iso = isoDateFromToday(days);
              return (
                <SelectCard
                  key={days}
                  label={`In ${days} days`}
                  sublabel={formatDate(iso)}
                  selected={examDate === iso}
                  onPress={() => {
                    setExamDate(iso);
                    setReaction(DATE_REACTION[days]);
                  }}
                />
              );
            })}
            {Platform.OS !== "web" ? (
              <SelectCard
                icon="calendar-outline"
                label="Pick my exam date"
                sublabel={EXAM_OFFSETS.some((d) => isoDateFromToday(d) === examDate) ? undefined : formatDate(examDate)}
                selected={!EXAM_OFFSETS.some((d) => isoDateFromToday(d) === examDate)}
                onPress={() => setShowPicker(true)}
              />
            ) : null}
            <Text className="font-regular text-sm text-muted">Not booked yet? Keep 60 days: you can change it later.</Text>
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
                    setReaction({ text: "Got it. I'll plan around that date.", mood: "think" });
                  }
                }}
              />
            ) : null}
          </>
        ) : null}

        {step === 3 ? (
          <>
            <SelectCard
              icon="cafe-outline"
              label="20 mins / day"
              sublabel="Light: a micro-drill and one practice task"
              selected={minutes === 20}
              onPress={() => {
                setMinutes(20);
                setReaction(MINUTES_REACTION[20]);
              }}
            />
            <SelectCard
              icon="book-outline"
              label="45 mins / day"
              sublabel="Steady: the full daily plan"
              selected={minutes === 45}
              onPress={() => {
                setMinutes(45);
                setReaction(MINUTES_REACTION[45]);
              }}
            />
            <SelectCard
              icon="rocket-outline"
              label="60+ mins / day"
              sublabel="Intensive: daily plan plus extra practice"
              selected={minutes === 60}
              onPress={() => {
                setMinutes(60);
                setReaction(MINUTES_REACTION[60]);
              }}
            />
          </>
        ) : null}

        {step === 4 ? (
          <>
            <SelectCard
              icon="chatbubble-outline"
              label="Simple English"
              sublabel="All tips and feedback in plain English"
              selected={lang === "en"}
              onPress={() => {
                setLang("en");
                setReaction({ text: "Simple English it is. Clear and short.", mood: "wave" });
              }}
            />
            <SelectCard
              icon="language-outline"
              label="English + Urdu/Hindi"
              sublabel="Extra hints in Roman Urdu/Hindi for tricky rules"
              selected={lang === "ur_hi"}
              onPress={() => {
                setLang("ur_hi");
                setReaction({ text: "I'll add Roman Urdu/Hindi hints for the tricky rules.", mood: "celebrate" });
              }}
            />
          </>
        ) : null}
      </View>
    </Screen>
  );
}
