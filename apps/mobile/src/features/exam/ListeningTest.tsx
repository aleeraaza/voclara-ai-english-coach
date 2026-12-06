// Stitch B2: Active Listening Test (Exam Mode). The recording plays once (PRD Flow 4); the
// timer starts with it. Answers are marked on the server, then the review shows the
// transcript with a replay button for each wrong answer.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeyboardScroll, type KeyboardScrollRef } from "@/components/KeyboardScroll";
import { Container, useBreakpoint } from "@/components/layout";
import { Button, Notice, ProgressBar } from "@/components/ui";
import { answeredCount, useCountdown, useElapsed } from "@/lib/exam";
import { apiErrorMessage, type AttemptContext, type TestDetail, useSubmitObjective } from "@/lib/tests";
import { brand } from "@/theme/tokens";

import { confirmExit, ExamBuddy, ExamModePill, ExamTopBar, goAfterAttempt, QuestionCard, QuestionJumper } from "./common";
import { speakersOf, speakLine, stopSpeaking } from "./speech";

type Phase = "ready" | "playing" | "answering";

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

  const lines = test.transcript;
  const speakers = speakersOf(lines);
  const limit = test.time_limit_seconds ?? 600;

  async function send() {
    if (submit.isPending) return;
    stopSpeaking();
    cancelled.current = true;
    setError(null);
    try {
      const res = await submit.mutateAsync({ testId: test.id, answers, context, mockId, timeSpent: elapsed() });
      goAfterAttempt(res.attempt_id, context, mockId);
    } catch (e) {
      setError((await apiErrorMessage(e)).message);
    }
  }

  const timer = useCountdown(limit, phase !== "ready", () => void send());

  useEffect(() => () => {
    cancelled.current = true;
    stopSpeaking();
  }, []);

  async function play() {
    setPhase("playing");
    for (let i = 0; i < lines.length; i++) {
      if (cancelled.current) return;
      setLineIdx(i);
      await speakLine(lines[i], speakers);
    }
    if (!cancelled.current) setPhase("answering");
  }

  const progress = lines.length ? (phase === "answering" ? 1 : lineIdx / lines.length) : 0;
  const answered = answeredCount(answers);

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      <View className={isTablet ? "px-8" : "px-5"}>
        <Container width="form">
          <ExamTopBar
            title={test.title}
            secondsLeft={phase === "ready" ? limit : timer.left}
            onExit={() => void confirmExit(phase !== "ready" || answered > 0)}
          />
        </Container>
      </View>
      <KeyboardScroll
        ref={scroll}
        className="flex-1"
        contentContainerClassName={isTablet ? "px-8" : "px-5"}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        <Container width="form" className="gap-4">
          <View className="gap-4 rounded-card border-b-4 border-shade/40 bg-charcoal p-5">
            <View className="flex-row items-center justify-between">
              <ExamModePill label="Exam Mode: Plays Once" />
              <Ionicons name="headset" size={22} color={brand.lime} />
            </View>
            <View className="h-10 flex-row items-end gap-1" aria-hidden>
              {Array.from({ length: 28 }, (_, i) => {
                const lit = i / 28 < progress;
                const h = 10 + ((i * 37) % 26);
                return <View key={i} className={lit ? "flex-1 rounded-full bg-lime" : "flex-1 rounded-full bg-white/20"} style={{ height: h }} />;
              })}
            </View>
            {phase === "ready" ? (
              <View className="gap-3">
                <Text className="font-regular text-sm text-white">
                  You will hear the recording once only. Read the questions first, then press play. The timer starts when the
                  recording starts.
                </Text>
                <Button variant="lime" icon="play" label="Play recording" onPress={() => void play()} />
              </View>
            ) : (
              <View className="gap-2">
                <ProgressBar value={progress} />
                <Text className="font-medium text-sm text-white">
                  {phase === "playing" ? `Playing... ${lineIdx + 1} / ${lines.length}` : "Recording finished. Check your answers."}
                </Text>
              </View>
            )}
          </View>

          <QuestionJumper
            questions={test.questions}
            answers={answers}
            onJump={(id) => scroll.current?.scrollTo({ y: positions.current[id] ?? 0, animated: true })}
          />

          {test.questions.map((q) => (
            <View key={q.id} onLayout={(e) => (positions.current[q.id] = e.nativeEvent.layout.y)}>
              <QuestionCard q={q} value={answers[q.id] ?? ""} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} />
            </View>
          ))}
        </Container>
      </KeyboardScroll>
      <View className="border-t-2 border-line bg-surface px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
        <Container width="form" className="gap-2">
          {error ? <Notice text={error} /> : null}
          <View className="flex-row items-center gap-2">
            <ExamBuddy progress={answered} total={test.questions.length} secondsLeft={phase === "ready" ? limit : timer.left} />
            <View className="flex-1">
              <Button
                variant="lime"
                label={`Submit answers (${answered}/${test.questions.length})`}
                onPress={() => void send()}
                loading={submit.isPending}
                disabled={phase === "ready"}
              />
            </View>
          </View>
        </Container>
      </View>
    </View>
  );
}
