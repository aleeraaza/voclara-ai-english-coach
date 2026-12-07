// Quick check, Speaking, as a short chat: the mascot asks 3 Part 1 style questions out loud
// while the words appear in its bubble. The student taps to start and stop each answer
// (up to 45 seconds), can record it again, then confirms. The recordings are uploaded and
// graded with the paragraph on the "analysing" step.
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import Ionicons from "@expo/vector-icons/Ionicons";

import { AnswerBubble, clock, MascotBubble, RecordingBubble, useWordReveal } from "@/components/MascotChat";
import { Button, IconButton, LinkButton, Notice, Screen } from "@/components/ui";
import { speakText, stopSpeaking } from "@/features/exam/speech";
import { PLACEMENT_SPEAK_SECONDS, PLACEMENT_SPEAKING_QUESTIONS } from "@/lib/placement";
import { useAppTheme } from "@/theme/useAppTheme";

import { SkillTabs } from "./SkillTabs";

const MIN_SECONDS = 5;
const QUESTIONS = PLACEMENT_SPEAKING_QUESTIONS;

/** asking: the mascot is speaking. ready: tap to answer. recording. review: confirm or redo. */
type Stage = "asking" | "ready" | "recording" | "review";
export type MiniRecording = { uri: string; durationSeconds: number };

export function MiniSpeaking({ onDone, onSkip }: { onDone: (r: MiniRecording[]) => void; onSkip: () => void }) {
  const { colors } = useAppTheme();
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const rec = useAudioRecorderState(recorder, 150);
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<Stage>("asking");
  const [answers, setAnswers] = useState<MiniRecording[]>([]);
  const [pending, setPending] = useState<MiniRecording | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The last question the device voice finished reading (kept per question, so a new
  // question needs no reset).
  const [voiced, setVoiced] = useState<string | null>(null);
  const stopping = useRef(false);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);

  const question = QUESTIONS[index];
  const typed = useWordReveal(question);
  const typingDone = typed >= question.split(/\s+/).length;
  // "asking" turns into "ready" once the question is fully asked (voice and words).
  const shown: Stage = stage === "asking" && voiced === question && typingDone ? "ready" : stage;

  // Ask each question out loud as it arrives.
  useEffect(() => {
    let alive = true;
    void speakText(question).then(() => alive && setVoiced(question));
    return () => {
      alive = false;
      stopSpeaking();
    };
  }, [question]);

  useEffect(() => () => void recorder.stop().catch(() => undefined), [recorder]);

  const elapsed = Math.floor((rec.durationMillis ?? 0) / 1000);

  // Stops by itself at the limit.
  useEffect(() => {
    if (stage === "recording" && elapsed >= PLACEMENT_SPEAK_SECONDS) void stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsed, stage]);

  async function start() {
    setError(null);
    stopSpeaking();
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setError("Allow microphone access to answer, or skip this part for now.");
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    stopping.current = false;
    setPending(null);
    setStage("recording");
  }

  async function stop() {
    if (stopping.current) return;
    stopping.current = true;
    const seconds = Math.round((recorder.getStatus().durationMillis ?? 0) / 1000);
    await recorder.stop();
    const uri = recorder.uri;
    if (!uri || seconds < MIN_SECONDS) {
      setError(`That was very short. Try speaking for at least ${MIN_SECONDS} seconds.`);
      setStage("asking");
      return;
    }
    setPending({ uri, durationSeconds: seconds });
    setStage("review");
  }

  function confirm() {
    if (!pending) return;
    const all = [...answers, pending];
    setAnswers(all);
    setPending(null);
    if (index === QUESTIONS.length - 1) {
      onDone(all);
      return;
    }
    setIndex(index + 1);
    setStage("asking");
  }

  /** Leaving early keeps the answers already confirmed; with none, Speaking is skipped. */
  function leave() {
    stopSpeaking();
    if (answers.length) onDone(answers);
    else onSkip();
  }

  const last = index === QUESTIONS.length - 1;
  const hint = {
    asking: "Listen to the question...",
    ready: `Tap the button and answer out loud. Up to ${PLACEMENT_SPEAK_SECONDS} seconds.`,
    recording: "Tap again when you finish.",
    review: "Happy with it? Tap the mic to record again.",
  }[shown];

  return (
    <Screen
      width="form"
      scroll={false}
      footer={
        <View className="gap-3">
          {error ? <Notice text={error} /> : null}
          <Text className="text-center font-regular text-xs text-muted">{hint}</Text>
          {shown === "asking" ? (
            <Button label="Listening..." icon="headset-outline" disabled onPress={() => undefined} />
          ) : shown === "ready" ? (
            <Button label="Start answering" icon="mic" onPress={() => void start()} />
          ) : stage === "recording" ? (
            <Button
              variant="danger"
              icon="stop"
              label={`Stop · ${clock(elapsed)} / ${clock(PLACEMENT_SPEAK_SECONDS)}`}
              onPress={() => void stop()}
            />
          ) : (
            <View className="flex-row gap-2">
              <Pressable
                onPress={() => void start()}
                accessibilityRole="button"
                accessibilityLabel="Record again"
                className="h-[52px] w-14 items-center justify-center rounded-2xl border-[1.5px] border-line bg-card active:opacity-80"
              >
                <Ionicons name="mic-outline" size={22} color={colors.ink} />
              </Pressable>
              <View className="flex-1">
                <Button label={last ? "Finish" : "Confirm and next"} onPress={confirm} />
              </View>
            </View>
          )}
        </View>
      }
    >
      <View className="h-14 flex-row items-center justify-between">
        <IconButton icon="close" label="Skip speaking" onPress={leave} />
        <LinkButton label={answers.length ? "Finish early" : "Skip for now"} tone="muted" onPress={leave} />
      </View>
      <SkillTabs
        active="speaking"
        fill={{ listening: 1, reading: 1, writing: 1, speaking: (answers.length + (pending ? 1 : 0)) / QUESTIONS.length }}
      />
      <Text className="mt-5 font-medium text-sm text-muted">
        Speaking · question {index + 1} of {QUESTIONS.length}
      </Text>
      <ScrollView
        ref={scroller}
        className="mt-3 flex-1"
        contentContainerClassName="gap-3 pb-2"
        onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })}
      >
        {QUESTIONS.slice(0, index + 1).map((q, i) => (
          <View key={q} className="gap-3">
            <MascotBubble text={q} typing={i === index} talking={i === index && shown === "asking"} />
            {answers[i] ? <AnswerBubble seconds={answers[i].durationSeconds} /> : null}
          </View>
        ))}
        {stage === "recording" ? <RecordingBubble seconds={elapsed} level={rec.metering ?? -60} /> : null}
        {stage === "review" && pending ? <AnswerBubble seconds={pending.durationSeconds} /> : null}
        {shown === "ready" ? (
          <Pressable onPress={() => void speakText(question)} accessibilityRole="button" className="ml-11 flex-row items-center gap-1.5 self-start">
            <Ionicons name="volume-medium-outline" size={16} color={colors.muted} />
            <Text className="font-medium text-[13px] text-muted">Hear it again</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
