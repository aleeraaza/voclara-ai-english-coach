// Stitch B2: Active Listening Test (Exam Mode). The recording plays once (PRD Flow 4); the
// timer starts with it. Answers are marked on the server, then the review shows the
// transcript with a replay button for each wrong answer. Tests with recorded audio play the
// MP3 lines (recording.ts; the transcript stays on the server until the review); the others
// are read by the device voice.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeyboardScroll, type KeyboardScrollRef } from "@/components/KeyboardScroll";
import { Container, useBreakpoint } from "@/components/layout";
import { Button, Notice, ProgressBar } from "@/components/ui";
import { answeredCount, useCountdown, useElapsed } from "@/lib/exam";
import { audioUrls } from "@/lib/offline";
import { apiErrorMessage, type AttemptContext, type TestDetail, useSubmitObjective } from "@/lib/tests";
import { brand } from "@/theme/tokens";

import { confirmExit, ExamBuddy, ExamModePill, ExamTopBar, goAfterAttempt, QuestionJumper } from "./common";
import { QuestionList } from "./QuestionList";
import { playRecording } from "./recording";
import { speakersOf, speakLine, stopSpeaking } from "./speech";

type Phase = "ready" | "loading" | "playing" | "answering";

export function ListeningTest({ test, context, mockId }: { test: TestDetail; context: AttemptContext; mockId?: string | null }) {
  const insets = useSafeAreaInsets();
  const { isTablet } = useBreakpoint();
  const [phase, setPhase] = useState<Phase>("ready");
  const [lineIdx, setLineIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const submit = useSubmitObjective();
  const elapsed = useElapsed();
  const cancelled = useRef(false);
  const scroll = useRef<KeyboardScrollRef>(null);
  const positions = useRef<Record<string, number>>({});

  const recorded = test.audio.length > 0;
  const lines = test.transcript;
  const speakers = speakersOf(lines);
  const total = recorded ? test.audio.length : lines.length;
  const recording = useRef<{ stop: () => void } | null>(null);
  const stopAll = () => {
    recording.current?.stop();
    stopSpeaking();
  };
  const limit = test.time_limit_seconds ?? 600;

  async function send() {
    if (submit.isPending) return;
    stopAll();
    cancelled.current = true;
    setError(null);
    try {
      const res = await submit.mutateAsync({ testId: test.id, title: test.title, answers, context, mockId, timeSpent: elapsed() });
      if (res.queued) router.replace({ pathname: "/offline", params: { queued: "1" } });
      else goAfterAttempt(res.attempt_id, context, mockId);
    } catch (e) {
      setError((await apiErrorMessage(e)).message);
    }
  }

  const timer = useCountdown(limit, phase === "playing" || phase === "answering", () => void send());

  useEffect(() => () => {
    cancelled.current = true;
    recording.current?.stop();
    stopSpeaking();
  }, []);

  async function play() {
    if (recorded) {
      setPhase("loading");
      setError(null);
      let urls: Record<string, string>;
      try {
        urls = await audioUrls(test.id, test.audio);
      } catch {
        setPhase("ready");
        setError("Couldn't load the recording. Check your connection and try again.");
        return;
      }
      if (cancelled.current) return;
      setPhase("playing");
      const r = playRecording(test.audio, urls, setLineIdx);
      recording.current = r;
      await r.done;
      if (!cancelled.current) setPhase("answering");
      return;
    }
    setPhase("playing");
    for (let i = 0; i < lines.length; i++) {
      if (cancelled.current) return;
      setLineIdx(i);
      await speakLine(lines[i], speakers);
    }
    if (!cancelled.current) setPhase("answering");
  }

  const progress = total ? (phase === "answering" ? 1 : lineIdx / total) : 0;
  const answered = answeredCount(answers);

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <View className={isTablet ? "px-8" : "px-4"}>
        <Container width="form">
          <ExamTopBar
            title={test.title}
            secondsLeft={phase === "ready" || phase === "loading" ? limit : timer.left}
            onExit={() => void confirmExit(phase === "playing" || phase === "answering" || answered > 0)}
          />
        </Container>
      </View>
      <KeyboardScroll
        ref={scroll}
        className="flex-1"
        contentContainerClassName={isTablet ? "px-8" : "px-4"}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        <Container width="form" className="gap-4">
          <View className="gap-4 rounded-card bg-charcoal p-4">
            <View className="flex-row items-center justify-between">
              <ExamModePill label="Exam Mode: Plays Once" />
              <Ionicons name="headset" size={22} color={brand.white} />
            </View>
            <View className="h-10 flex-row items-end gap-1" aria-hidden>
              {Array.from({ length: 28 }, (_, i) => {
                const lit = i / 28 < progress;
                const h = 10 + ((i * 37) % 26);
                return <View key={i} className={lit ? "flex-1 rounded-full bg-white" : "flex-1 rounded-full bg-white/20"} style={{ height: h }} />;
              })}
            </View>
            {phase === "ready" || phase === "loading" ? (
              <View className="gap-3">
                <Text className="font-regular text-sm text-white">
                  You will hear the recording once only. Read the questions first, then press play. The timer starts when the
                  recording starts.
                </Text>
                <Button variant="primary" icon="play" label="Play recording" onPress={() => void play()} loading={phase === "loading"} />
              </View>
            ) : (
              <View className="gap-2">
                <ProgressBar value={progress} />
                <Text className="font-medium text-sm text-white">
                  {phase === "playing" ? `Playing... ${lineIdx + 1} / ${total}` : "Recording finished. Check your answers."}
                </Text>
              </View>
            )}
          </View>

          <QuestionJumper
            questions={test.questions}
            answers={answers}
            onJump={(id) => scroll.current?.scrollTo({ y: positions.current[id] ?? 0, animated: true })}
          />

          <QuestionList
            questions={test.questions}
            groups={test.extra.groups}
            answers={answers}
            onChange={(id, v) => setAnswers((a) => ({ ...a, [id]: v }))}
            onPlaced={(ids, y) => ids.forEach((id) => (positions.current[id] = y))}
          />
        </Container>
      </KeyboardScroll>
      <View className="border-t-2 border-line bg-paper px-4 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
        <Container width="form" className="gap-2">
          {error ? <Notice text={error} /> : null}
          <View className="flex-row items-center gap-2">
            <ExamBuddy progress={answered} total={test.questions.length} secondsLeft={phase === "ready" || phase === "loading" ? limit : timer.left} />
            <View className="flex-1">
              <Button
                variant="primary"
                label={`Submit answers (${answered}/${test.questions.length})`}
                onPress={() => void send()}
                loading={submit.isPending}
                disabled={phase === "ready" || phase === "loading"}
              />
            </View>
          </View>
        </Container>
      </View>
    </View>
  );
}
