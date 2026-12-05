// Flow 1: Smart Onboarding wizard (5 steps), saved to the users table.
import DateTimePicker from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Platform, Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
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
      setStep(step + 1);
      return;
    }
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
        onBack={step > 0 ? () => setStep(step - 1) : undefined}
        title="Your IELTS goal"
        right={<Tag tone="lime" label={`${step + 1} / ${STEPS}`} />}
      />
      <ProgressBar value={(step + 1) / STEPS} />

      <View className="mt-6 flex-row items-end gap-2">
        <Mascot mood="wave" size={52} />
        <View className="mb-3 flex-1 rounded-card rounded-bl-md border-2 border-line bg-card px-4 py-3">
          <Text className="font-bold text-lg text-ink">{questions[step]}</Text>
        </View>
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
              onPress={() => setTestType("academic")}
            />
            <SelectCard
              icon="airplane-outline"
              label="General Training"
              sublabel="Migration, PR, work visas"
              selected={testType === "general"}
              onPress={() => setTestType("general")}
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
                onPress={() => setBand(b.value)}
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
                  onPress={() => setExamDate(iso)}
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
              onPress={() => setMinutes(20)}
            />
            <SelectCard
              icon="book-outline"
              label="45 mins / day"
              sublabel="Steady: the full daily plan"
              selected={minutes === 45}
              onPress={() => setMinutes(45)}
            />
            <SelectCard
              icon="rocket-outline"
              label="60+ mins / day"
              sublabel="Intensive: daily plan plus extra practice"
              selected={minutes === 60}
              onPress={() => setMinutes(60)}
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
              onPress={() => setLang("en")}
            />
            <SelectCard
              icon="language-outline"
              label="English + Urdu/Hindi"
              sublabel="Extra hints in Roman Urdu/Hindi for tricky rules"
              selected={lang === "ur_hi"}
              onPress={() => setLang("ur_hi")}
            />
          </>
        ) : null}
      </View>
    </Screen>
  );
}
