// Stitch Screen 7: AI Speaking Simulator. Part 1 and Part 3: the examiner voice reads each
// question (recording pauses while it speaks). Part 2: cue card, 1 minute to prepare, up to
// 2 minutes to speak. All parts are graded together, for one speaking credit.
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Container, useBreakpoint } from "@/components/layout";
import { Mascot } from "@/components/Mascot";
import { Button, LinkButton, Notice, Pill } from "@/components/ui";
import { formatClock, useElapsed } from "@/lib/exam";
import { useProfile } from "@/lib/profile";
import { apiErrorMessage, type AttemptContext, type RecordedPart, type TestDetail, useEvaluateSpeaking } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

import { confirmExit, ExamTopBar, goAfterAttempt } from "./common";
import { speakText, stopSpeaking } from "./speech";

type Part = 1 | 2 | 3;
type Stage =
  | { kind: "intro" }
  | { kind: "questions"; part: 1 | 3; index: number; asking: boolean }
  | { kind: "prep"; left: number }
  | { kind: "cue"; left: number }
  | { kind: "done" };

const PREP_SECONDS = 60;

/** Live level bars from the recorder's metering (dB, about -60 quiet to 0 loud). */
function LevelBars({ level, active }: { level: number; active: boolean }) {
  const norm = active ? Math.max(0, Math.min(1, (level + 60) / 60)) : 0;
  return (
    <View className="h-16 flex-row items-center justify-center gap-1.5" aria-hidden>
      {Array.from({ length: 13 }, (_, i) => {
        const shape = 1 - Math.abs(i - 6) / 7;
        const h = 8 + norm * 52 * shape * (0.6 + ((i * 7) % 5) / 10);
        return <View key={i} className={i % 2 ? "w-1.5 rounded-full bg-lime" : "w-1.5 rounded-full bg-purple"} style={{ height: h }} />;
      })}
    </View>
  );
}

export function SpeakingTest({
  test,
  context,
  mockId,
  partsParam,
}: {
  test: TestDetail;
  context: AttemptContext;
  mockId?: string | null;
  partsParam?: string;
}) {
  const insets = useSafeAreaInsets();
  const { isTablet } = useBreakpoint();
  const { colors } = useAppTheme();
  const { data: profile } = useProfile();
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const rec = useAudioRecorderState(recorder, 150);
  const evaluate = useEvaluateSpeaking();
  const elapsed = useElapsed();

  const extra = test.extra;
  const onlyPart2 = context === "diagnostic" || partsParam === "2" || !(extra.part1?.length || extra.part3?.length);
  const parts: Part[] = onlyPart2 ? [2] : [1, 2, 3];
  const speakSeconds = extra.part2_seconds ?? 120;

  const [stage, setStage] = useState<Stage>({ kind: "intro" });
  const [recordings, setRecordings] = useState<RecordedPart[]>([]);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const unmounted = useRef(false);

  useEffect(() => () => {
    unmounted.current = true;
    stopSpeaking();
    void recorder.stop().catch(() => undefined);
  }, [recorder]);

  // Part 2 clocks: preparation, then speaking (auto-stops at the limit).
  useEffect(() => {
    if (stage.kind !== "prep" && stage.kind !== "cue") return;
    if (stage.left <= 0) {
      if (stage.kind === "prep") void startCue();
      else void finishPart(2);
      return;
    }
    const t = setTimeout(() => setStage((s) => (s.kind === stage.kind ? { ...s, left: s.left - 1 } : s)), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  async function begin() {
    setError(null);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setError({ code: "mic", message: "Allow microphone access to practise speaking." });
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await startPart(parts[0]);
  }

  async function startPart(part: Part) {
    if (part === 2) {
      setStage({ kind: "prep", left: PREP_SECONDS });
      await speakText("Now, I'm going to give you a topic. You have one minute to prepare.");
      return;
    }
    const questions = (part === 1 ? extra.part1 : extra.part3) ?? [];
    await recorder.prepareToRecordAsync();
    await ask(part, 0, questions);
  }

  async function ask(part: 1 | 3, index: number, questions: string[]) {
    setStage({ kind: "questions", part, index, asking: true });
    if (recorder.isRecording) recorder.pause();
    await speakText(questions[index]);
    if (unmounted.current) return;
    recorder.record();
    setStage({ kind: "questions", part, index, asking: false });
  }

  async function startCue() {
    await speakText("Please start speaking now.");
    await recorder.prepareToRecordAsync();
    recorder.record();
    setStage({ kind: "cue", left: speakSeconds });
  }

  async function finishPart(part: Part) {
    const seconds = Math.round((recorder.getStatus().durationMillis ?? 0) / 1000);
    await recorder.stop();
    const uri = recorder.uri;
    const next = uri && seconds >= 1 ? [...recordings, { part, uri, durationSeconds: seconds }] : recordings;
    setRecordings(next);
    const following = parts[parts.indexOf(part) + 1];
    if (following) await startPart(following);
    else setStage({ kind: "done" });
  }

  async function nextQuestion() {
    if (stage.kind !== "questions") return;
    const questions = (stage.part === 1 ? extra.part1 : extra.part3) ?? [];
    if (stage.index + 1 < questions.length) await ask(stage.part, stage.index + 1, questions);
    else await finishPart(stage.part);
  }

  async function submit() {
    setError(null);
    if (recordings.length === 0) {
      setError({ code: "empty", message: "Nothing was recorded. Check your microphone and try again." });
      return;
    }
    try {
      const res = await evaluate.mutateAsync({ testId: test.id, parts: recordings, context, mockId, timeSpent: elapsed() });
      goAfterAttempt(res.attempt_id, context, mockId);
    } catch (e) {
      setError(await apiErrorMessage(e));
    }
  }

  if (evaluate.isPending) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-surface px-8">
        <Mascot mood="listen" size={110} glow />
        <Text className="text-center font-bold text-xl text-ink">The examiner is listening to your answers</Text>
        <Text className="text-center font-regular text-base text-muted">This can take up to a minute.</Text>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  const recording = rec.isRecording;
  const partLabel =
    stage.kind === "questions" ? `Speaking Part ${stage.part}` : stage.kind === "prep" || stage.kind === "cue" ? "Speaking Part 2 - Cue Card" : test.title;
  const clock = stage.kind === "prep" || stage.kind === "cue" ? stage.left : null;
  const cue = extra.cue;
  const credits = profile?.speaking_credits ?? 0;
  const freeDiagnostic = context === "diagnostic";

  let body: React.ReactNode = null;
  if (stage.kind === "intro") {
    body = (
      <View className="gap-4">
        <View className="items-center gap-3 rounded-card border-b-4 border-shade/40 bg-charcoal p-6">
          <Mascot mood="wave" size={90} glow />
          <Text className="text-center font-bold text-xl text-white">{onlyPart2 ? "One cue card" : "Parts 1, 2 and 3"}</Text>
          <Text className="text-center font-regular text-sm text-white">
            {onlyPart2
              ? `You get 1 minute to prepare, then speak for up to ${speakSeconds === 60 ? "1 minute" : "2 minutes"}.`
              : "The examiner asks short questions, then gives you a cue card, then asks follow-up questions. About 12 minutes."}
          </Text>
        </View>
        <View className="gap-2 rounded-card border-2 border-line bg-card p-4">
          {["Find a quiet place and use headphones if you can.", "Speak naturally; accents are never marked down.", "Answers are graded together when you finish."].map(
            (t) => (
              <View key={t} className="flex-row items-start gap-2">
                <Ionicons name="checkmark-circle" size={18} color={colors.limeText} />
                <Text className="flex-1 font-regular text-sm text-ink">{t}</Text>
              </View>
            ),
          )}
        </View>
      </View>
    );
  } else if (stage.kind === "questions") {
    const questions = (stage.part === 1 ? extra.part1 : extra.part3) ?? [];
    body = (
      <View className="gap-4">
        <Text className="font-medium text-sm text-muted">
          Question {stage.index + 1} of {questions.length}
        </Text>
        <View className="rounded-card border-2 border-line bg-card p-5">
          <Text className="font-bold text-xl leading-8 text-ink">{questions[stage.index]}</Text>
        </View>
      </View>
    );
  } else if (stage.kind === "prep" || stage.kind === "cue") {
    body = cue ? (
      <View className="gap-3 rounded-card border-2 border-line bg-card p-5">
        <Text className="font-bold text-lg text-ink">{cue.topic}</Text>
        <Text className="font-medium text-sm text-muted">You should say:</Text>
        {cue.bullets.map((b) => (
          <View key={b} className="flex-row gap-2">
            <Text className="font-bold text-base text-ink">-</Text>
            <Text className="flex-1 font-regular text-base text-ink">{b}</Text>
          </View>
        ))}
        <Text className="font-regular text-base text-ink">{cue.explain}</Text>
      </View>
    ) : null;
  } else {
    body = (
      <View className="items-center gap-3 py-6">
        <Mascot mood="celebrate" size={100} glow />
        <Text className="text-center font-bold text-xl text-ink">All parts recorded</Text>
        <Text className="text-center font-regular text-base text-muted">
          {recordings.length} recording{recordings.length === 1 ? "" : "s"},{" "}
          {formatClock(recordings.reduce((s, r) => s + r.durationSeconds, 0))} in total.
          {freeDiagnostic ? "" : ` Grading uses 1 speaking credit (you have ${credits}).`}
        </Text>
      </View>
    );
  }

  const voiceArea =
    stage.kind === "questions" || stage.kind === "cue" ? (
      <View className="items-center gap-2 rounded-card bg-charcoal p-5">
        <LevelBars level={rec.metering ?? -60} active={recording} />
        <Text className="font-medium text-sm text-white">
          {stage.kind === "questions" && stage.asking ? "Examiner is speaking..." : recording ? `Recording ${formatClock((rec.durationMillis ?? 0) / 1000)}` : "Paused"}
        </Text>
      </View>
    ) : null;

  const pad = isTablet ? "px-8" : "px-5";
  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      <View className={pad}>
        <Container width="form">
          <ExamTopBar
            title={partLabel}
            secondsLeft={clock}
            onExit={() => void confirmExit(stage.kind !== "intro")}
            right={stage.kind === "prep" ? <Pill tone="purple" label="Prepare" /> : undefined}
          />
        </Container>
      </View>
      <ScrollView className="flex-1" contentContainerClassName={pad} contentContainerStyle={{ paddingBottom: 24 }}>
        <Container width="form" className="gap-4">
          {body}
          {voiceArea}
        </Container>
      </ScrollView>
      <View className="border-t-2 border-line bg-surface px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
        <Container width="form" className="gap-2">
          {error ? (
            <View className="gap-2">
              <Notice text={error.message} />
              {error.code === "no_credits" || error.code === "pro_required" ? (
                <LinkButton label="See Pro plans" onPress={() => router.push("/paywall")} />
              ) : null}
            </View>
          ) : null}
          {stage.kind === "intro" ? <Button variant="lime" icon="mic" label="Start speaking test" onPress={() => void begin()} /> : null}
          {stage.kind === "prep" ? <Button variant="lime" label="I'm ready, start speaking" onPress={() => setStage({ kind: "prep", left: 0 })} /> : null}
          {stage.kind === "questions" ? (
            <Button
              variant="lime"
              label="Next question"
              icon="arrow-forward"
              onPress={() => void nextQuestion()}
              disabled={stage.asking}
            />
          ) : null}
          {stage.kind === "cue" ? (
            <View className="flex-row items-center justify-center">
              <Pressable
                onPress={() => void finishPart(2)}
                accessibilityRole="button"
                accessibilityLabel="Stop recording"
                className={cn("h-16 w-16 items-center justify-center rounded-full bg-coral active:opacity-80")}
              >
                <Ionicons name="stop" size={28} color={brand.white} />
              </Pressable>
            </View>
          ) : null}
          {stage.kind === "done" ? (
            <Button variant="lime" icon="sparkles" label="Submit for AI Examiner Grading" onPress={() => void submit()} />
          ) : null}
        </Container>
      </View>
    </View>
  );
}
