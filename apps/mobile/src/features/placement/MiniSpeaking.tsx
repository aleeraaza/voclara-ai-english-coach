// Quick check, Speaking, as a short chat: the mascot asks 3 Part 1 style questions out loud
// while the words appear in its bubble. The student presses and holds the button while
// answering (up to 45 seconds); a red fill grows as they speak, and letting go sends the
// answer and moves on. The recordings are uploaded and graded with the paragraph on the
// "analysing" step.
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import Ionicons from "@expo/vector-icons/Ionicons";

import { haptic } from "@/lib/motion";
import { AnswerBubble, clock, MascotBubble, RecordingBubble, useWordReveal } from "@/components/MascotChat";
import { Button, IconButton, LinkButton, Notice, Screen } from "@/components/ui";
import { speakText, stopSpeaking } from "@/features/exam/speech";
import { PLACEMENT_SPEAK_SECONDS, PLACEMENT_SPEAKING_QUESTIONS } from "@/lib/placement";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";
import { useScreenReader } from "@/lib/a11y";

import { SkillTabs } from "./SkillTabs";

const MIN_SECONDS = 5;
const QUESTIONS = PLACEMENT_SPEAKING_QUESTIONS;

/** asking: the mascot is speaking. ready: hold to answer. starting: mic opening. recording. */
type Stage = "asking" | "ready" | "starting" | "recording";
export type MiniRecording = { uri: string; durationSeconds: number };

const tap = haptic.tap;

export function MiniSpeaking({ onDone, onSkip }: { onDone: (r: MiniRecording[]) => void; onSkip: () => void }) {
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const rec = useAudioRecorderState(recorder, 150);
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<Stage>("asking");
  const [answers, setAnswers] = useState<MiniRecording[]>([]);
  const [error, setError] = useState<string | null>(null);
  // The last question the device voice finished reading (kept per question, so a new
  // question needs no reset).
  const [voiced, setVoiced] = useState<string | null>(null);
  // True while the finger is on the button. Opening the mic is async, so a release that
  // comes before it is ready must cancel the recording instead of leaving it running.
  const holding = useRef(false);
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

  // Sends by itself at the limit, even if the finger is still down.
  useEffect(() => {
    if (stage === "recording" && elapsed >= PLACEMENT_SPEAK_SECONDS) void release();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsed, stage]);

  async function press() {
    if (shown !== "ready") return;
    holding.current = true;
    setError(null);
    stopSpeaking();
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      holding.current = false;
      setError("Allow microphone access to answer, or skip this part for now.");
      return;
    }
    // The permission popup takes the finger off the button: ask for a fresh press.
    if (!holding.current) {
      setError("Microphone is on. Now press and hold the button while you answer.");
      return;
    }
    setStage("starting");
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    if (!holding.current) {
      setStage("ready");
      setError(`Keep holding the button while you speak, for at least ${MIN_SECONDS} seconds.`);
      return;
    }
    recorder.record();
    tap();
    stopping.current = false;
    setStage("recording");
  }

  /** Letting go stops the recording and sends it; too short and it asks again. */
  async function release() {
    holding.current = false;
    if (stage !== "recording" || stopping.current) return;
    stopping.current = true;
    tap();
    const seconds = Math.round((recorder.getStatus().durationMillis ?? 0) / 1000);
    await recorder.stop();
    const uri = recorder.uri;
    if (!uri || seconds < MIN_SECONDS) {
      setError(`That was very short. Hold the button and speak for at least ${MIN_SECONDS} seconds.`);
      setStage("ready");
      return;
    }
    const all = [...answers, { uri, durationSeconds: seconds }];
    setAnswers(all);
    if (index === QUESTIONS.length - 1) {
      onDone(all);
      return;
    }
    setIndex(index + 1);
    setStage("asking");
  }

  /** Leaving early keeps the answers already sent; with none, Speaking is skipped. */
  function leave() {
    stopSpeaking();
    if (answers.length) onDone(answers);
    else onSkip();
  }

  const hint = {
    asking: "Listen to the question...",
    ready: `Press and hold while you answer, up to ${PLACEMENT_SPEAK_SECONDS} seconds. Let go to send.`,
    starting: "Opening the microphone...",
    recording: "Let go when you finish.",
  }[shown];

  return (
    <Screen tone="paper"
      width="form"
      scroll={false}
      footer={
        <View className="gap-3">
          {error ? <Notice text={error} /> : null}
          <Text className="text-center font-regular text-xs text-muted">{hint}</Text>
          {shown === "asking" ? (
            <Button label="Listening..." icon="headset-outline" disabled onPress={() => undefined} />
          ) : (
            <HoldToTalk
              recording={stage === "recording"}
              elapsedMs={rec.durationMillis ?? 0}
              onPressIn={() => void press()}
              onPressOut={() => void release()}
            />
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
        fill={{ listening: 1, reading: 1, writing: 1, speaking: answers.length / QUESTIONS.length }}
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
        {shown === "ready" ? <HearAgain onPress={() => void speakText(question)} /> : null}
      </ScrollView>
    </Screen>
  );
}

function HearAgain({ onPress }: { onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" className="ml-11 flex-row items-center gap-1.5 self-start">
      <Ionicons name="volume-medium-outline" size={16} color={colors.muted} />
      <Text className="font-medium text-[13px] text-muted">Hear it again</Text>
    </Pressable>
  );
}

/**
 * The press-and-hold answer button. While held, a red fill grows from the left with the
 * recording time (full at the limit), so the student sees how long they have left.
 */
function HoldToTalk({
  recording,
  elapsedMs,
  onPressIn,
  onPressOut,
}: {
  recording: boolean;
  elapsedMs: number;
  onPressIn: () => void;
  onPressOut: () => void;
}) {
  const { colors } = useAppTheme();
  // With a screen reader on, a double tap can't hold: tap once to start, once to send.
  const screenReader = useScreenReader();
  const fill = useSharedValue(0);
  useEffect(() => {
    const target = recording ? Math.min(1, elapsedMs / (PLACEMENT_SPEAK_SECONDS * 1000)) : 0;
    // The recorder reports every 150 ms; easing over that gap keeps the bar moving smoothly.
    fill.value = withTiming(target, { duration: recording ? 160 : 200, easing: Easing.linear });
  }, [recording, elapsedMs, fill]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const seconds = Math.floor(elapsedMs / 1000);

  return (
    <Pressable
      onPressIn={screenReader ? undefined : onPressIn}
      onPressOut={screenReader ? undefined : onPressOut}
      onPress={screenReader ? (recording ? onPressOut : onPressIn) : undefined}
      accessibilityRole="button"
      accessibilityLabel={
        screenReader
          ? recording
            ? "Recording. Double tap to send your answer"
            : "Double tap to start your answer"
          : recording
            ? "Recording. Let go to send your answer"
            : "Press and hold to answer"
      }
      className={cn(
        "h-14 overflow-hidden rounded-2xl border-[1.5px]",
        recording ? "border-danger bg-danger/10" : "border-ink bg-inverse",
      )}
    >
      <Animated.View style={[{ position: "absolute", left: 0, top: 0, bottom: 0 }, fillStyle]}>
        <View className="h-full w-full bg-danger/30" />
      </Animated.View>
      <View className="flex-1 flex-row items-center justify-center gap-2">
        {recording ? (
          <>
            <View className="h-2.5 w-2.5 rounded-full bg-danger" />
            <Text className="font-bold text-base text-ink">
              Recording · {clock(seconds)} / {clock(PLACEMENT_SPEAK_SECONDS)}
            </Text>
          </>
        ) : (
          <>
            <Ionicons name="mic" size={20} color={colors.onInverse} />
            <Text className="font-bold text-base text-on-inverse">Hold to answer</Text>
          </>
        )}
      </View>
    </Pressable>
  );
}
