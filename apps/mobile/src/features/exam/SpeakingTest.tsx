// Stitch Screen 7 / redesign r-21: AI Speaking Simulator. Parts 1 and 3 run as a chat: the
// mascot examiner reads each question aloud while its words appear, then the answer records
// (recording pauses while it speaks) and shows as a bubble. Part 2: cue card, 1 minute to prepare, up to
// 2 minutes to speak. Part 3 follow-ups are written from the Part 2 answer while the student
// waits a few seconds (PREMIUM_PLAN.md 5.3), else the set's standard questions are used.
// All parts are graded together, for one speaking credit.
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  getRecordingPermissionsAsync,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { router } from "expo-router";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { haptic } from "@/lib/motion";
import { Container, useBreakpoint } from "@/components/layout";
import { Mascot } from "@/components/Mascot";
import { AnswerBubble, MascotBubble, RecordingBubble } from "@/components/MascotChat";
import { Button, IconChip, LinkButton, Notice, Pill } from "@/components/ui";
import { formatClock, useElapsed } from "@/lib/exam";
import { useProfile } from "@/lib/profile";
import { apiErrorMessage, type AttemptContext, type AudioLine, fetchFollowups, type RecordedPart, type TestDetail, useEvaluateSpeaking } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

import { confirmExit, ExamTopBar, goAfterAttempt } from "./common";
import { signLines } from "./recording";
import { speakRecorded, speakText, stopSpeaking } from "./speech";

type Part = 1 | 2 | 3;
type Stage =
  | { kind: "intro" }
  | { kind: "questions"; part: 1 | 3; index: number; asking: boolean }
  | { kind: "prep"; left: number }
  | { kind: "cue"; left: number }
  | { kind: "thinking" }
  | { kind: "done" };

const PREP_SECONDS = 60;

/** Live level bars from the recorder's metering (dB, about -60 quiet to 0 loud). */
export function LevelBars({ level, active }: { level: number; active: boolean }) {
  const norm = active ? Math.max(0, Math.min(1, (level + 60) / 60)) : 0;
  return (
    <View className="h-16 flex-row items-center justify-center gap-1.5" aria-hidden>
      {Array.from({ length: 13 }, (_, i) => {
        const shape = 1 - Math.abs(i - 6) / 7;
        const h = 8 + norm * 52 * shape * (0.6 + ((i * 7) % 5) / 10);
        return <View key={i} className={i % 2 ? "w-1.5 rounded-full bg-brand/40" : "w-1.5 rounded-full bg-brand"} style={{ height: h }} />;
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
  const { t } = useTranslation();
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
  // Part 3 questions: the set's standard ones until follow-ups arrive after Part 2.
  const [part3, setPart3] = useState<string[]>(extra.part3 ?? []);
  const followupsId = useRef<string | null>(null);
  // Spoken follow-ups by line id (p3-0 ...). Once follow-ups replace the standard questions,
  // the standard recordings no longer match, so a missing entry means the device voice.
  const followupVoice = useRef<Record<string, { line: AudioLine; url: string } | null> | null>(null);
  const questionsOf = (part: 1 | 3) => (part === 1 ? extra.part1 ?? [] : part3);

  const [stage, setStage] = useState<Stage>({ kind: "intro" });
  const [recordings, setRecordings] = useState<RecordedPart[]>([]);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const unmounted = useRef(false);
  // Seconds spent on each answered question of the current part (for the chat bubbles), and
  // where the recorder's clock stood when the current answer began.
  const [answerSeconds, setAnswerSeconds] = useState<number[]>([]);
  const answerStart = useRef(0);
  const chat = useRef<ComponentRef<typeof ScrollView>>(null);
  // Before the system asks for the microphone, the intro says why (once it's allowed, the
  // line goes away).
  const [micAllowed, setMicAllowed] = useState(true);
  useEffect(() => {
    void getRecordingPermissionsAsync()
      .then((p) => setMicAllowed(p.granted))
      .catch(() => undefined);
  }, []);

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

  // Recorded examiner lines by id (p1-0, p2-intro, p2-start, p3-0 ...), signed when the test
  // starts. Without them (or if signing fails) the device voice reads the same text.
  const examinerUrls = useRef<Record<string, string> | null>(null);
  function say(id: string, text: string) {
    if (followupVoice.current && id.startsWith("p3-")) {
      const spoken = followupVoice.current[id];
      return spoken ? speakRecorded(text, spoken.line, spoken.url) : speakText(text);
    }
    const line = test.audio.find((l) => l.id === id);
    const url = examinerUrls.current?.[id];
    return line && url ? speakRecorded(text, line, url) : speakText(text);
  }

  async function begin() {
    setError(null);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setError({ code: "mic", message: t("speaking.micError") });
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    if (test.audio.length) examinerUrls.current = await signLines(test.audio).catch(() => null);
    await startPart(parts[0]);
  }

  async function startPart(part: Part, override?: string[]) {
    if (part === 2) {
      setStage({ kind: "prep", left: PREP_SECONDS });
      await say("p2-intro", "Now, I'm going to give you a topic. You have one minute to prepare.");
      return;
    }
    const questions = override ?? questionsOf(part);
    setAnswerSeconds([]);
    await recorder.prepareToRecordAsync();
    await ask(part, 0, questions);
  }

  async function ask(part: 1 | 3, index: number, questions: string[]) {
    setStage({ kind: "questions", part, index, asking: true });
    if (recorder.isRecording) recorder.pause();
    await say(`p${part}-${index}`, questions[index]);
    if (unmounted.current) return;
    answerStart.current = recorder.getStatus().durationMillis ?? 0;
    recorder.record();
    haptic.tap();
    setStage({ kind: "questions", part, index, asking: false });
  }

  async function startCue() {
    await say("p2-start", "Please start speaking now.");
    await recorder.prepareToRecordAsync();
    recorder.record();
    haptic.tap();
    setStage({ kind: "cue", left: speakSeconds });
  }

  async function finishPart(part: Part) {
    const seconds = Math.round((recorder.getStatus().durationMillis ?? 0) / 1000);
    await recorder.stop();
    haptic.tap();
    const uri = recorder.uri;
    const recorded: RecordedPart | null = uri && seconds >= 1 ? { part, uri, durationSeconds: seconds } : null;
    let next = recorded ? [...recordings, recorded] : recordings;
    setRecordings(next);
    const following = parts[parts.indexOf(part) + 1];
    if (following === 3 && recorded && part3.length) {
      // Follow-ups from the Part 2 answer (uploads it now, so grading reuses the file).
      setStage({ kind: "thinking" });
      const { path, followups } = await fetchFollowups(test.id, recorded);
      if (unmounted.current) return;
      if (path) {
        next = next.map((r) => (r === recorded ? { ...r, path } : r));
        setRecordings(next);
      }
      if (followups) {
        followupsId.current = followups.followupsId;
        if (followups.dynamic) {
          followupVoice.current = Object.fromEntries(
            followups.questions.map((q, i) => {
              const a = followups.audio[i];
              return [`p3-${i}`, a ? { line: { id: `p3-${i}`, speaker: "Examiner", path: "", ms: a.ms }, url: a.data } : null];
            }),
          );
        }
        setPart3(followups.questions);
        await startPart(3, followups.questions);
        return;
      }
    }
    if (following) await startPart(following);
    else setStage({ kind: "done" });
  }

  async function nextQuestion() {
    if (stage.kind !== "questions") return;
    const questions = questionsOf(stage.part);
    const spent = Math.round(((recorder.getStatus().durationMillis ?? 0) - answerStart.current) / 1000);
    setAnswerSeconds((a) => [...a, Math.max(0, spent)]);
    if (stage.index + 1 < questions.length) await ask(stage.part, stage.index + 1, questions);
    else await finishPart(stage.part);
  }

  async function submit() {
    setError(null);
    if (recordings.length === 0) {
      setError({ code: "empty", message: t("speaking.emptyError") });
      return;
    }
    try {
      const res = await evaluate.mutateAsync({
        testId: test.id,
        parts: recordings,
        context,
        mockId,
        timeSpent: elapsed(),
        followupsId: followupsId.current,
      });
      goAfterAttempt(res.attempt_id, context, mockId);
    } catch (e) {
      setError(await apiErrorMessage(e));
    }
  }

  if (evaluate.isPending) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-paper px-8">
        <Mascot mood="listen" size={96} />
        <Text className="text-center font-bold text-xl text-ink">{t("speaking.listening")}</Text>
        <Text className="text-center font-regular text-base text-muted">{t("speaking.upToMinute")}</Text>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  const recording = rec.isRecording;
  const partLabel =
    stage.kind === "questions"
      ? t("speaking.partLabel", { part: stage.part })
      : stage.kind === "prep" || stage.kind === "cue"
        ? t("speaking.cueLabel")
        : stage.kind === "thinking"
          ? t("speaking.partLabel", { part: 3 })
          : test.title;
  const clock = stage.kind === "prep" || stage.kind === "cue" ? stage.left : null;
  const cue = extra.cue;
  const credits = profile?.speaking_credits ?? 0;
  const freeDiagnostic = context === "diagnostic";

  let body: React.ReactNode = null;
  if (stage.kind === "intro") {
    body = (
      <View className="gap-6 pt-6">
        <View className="items-center gap-2">
          <Mascot mood="wave" size={80} />
          <Text className="mt-1 text-center font-bold text-title text-ink">{onlyPart2 ? t("speaking.oneCue") : t("speaking.allParts")}</Text>
          <Text className="text-center font-regular text-sm text-muted">
            {onlyPart2
              ? t("speaking.oneCueHint", { time: speakSeconds === 60 ? t("speaking.oneMinute") : t("speaking.twoMinutes") })
              : t("speaking.allPartsHint")}
          </Text>
        </View>
        <View className="overflow-hidden rounded-card bg-field">
          {(
            [
              ...(micAllowed ? [] : ([["mic-outline", t("speaking.tipMic")]] as const)),
              ["headset-outline", t("speaking.tipQuiet")],
              ["happy-outline", t("speaking.tipAccent")],
              ["sparkles-outline", t("speaking.tipTogether")],
            ] as const
          ).map(([icon, tip], i, all) => (
            <View key={tip} className={cn("flex-row items-center gap-3 px-3.5 py-3", i < all.length - 1 && "border-b border-line")}>
              <IconChip icon={icon} size={32} />
              <Text className="flex-1 font-regular text-sm text-ink">{tip}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  } else if (stage.kind === "questions") {
    const questions = questionsOf(stage.part);
    body = (
      <View className="gap-3 pt-1">
        <Text className="font-medium text-sm text-muted">
          {t("speaking.questionOf", { part: stage.part, n: stage.index + 1, total: questions.length })}
        </Text>
        {questions.slice(0, stage.index + 1).map((q, i) => (
          <View key={`${stage.part}-${i}`} className="gap-3">
            <MascotBubble text={q} typing={i === stage.index} talking={i === stage.index && stage.asking} />
            {i < stage.index && answerSeconds[i] != null ? <AnswerBubble seconds={answerSeconds[i]} /> : null}
          </View>
        ))}
        {!stage.asking ? (
          <RecordingBubble
            seconds={Math.max(0, Math.round(((rec.durationMillis ?? 0) - answerStart.current) / 1000))}
            level={rec.metering ?? -60}
          />
        ) : null}
      </View>
    );
  } else if (stage.kind === "prep" || stage.kind === "cue") {
    body = cue ? (
      <View className="gap-3 rounded-card bg-field p-4">
        <Text className="font-bold text-lg text-ink">{cue.topic}</Text>
        <Text className="font-medium text-sm text-muted">{t("speaking.youShouldSay")}</Text>
        {cue.bullets.map((b) => (
          <View key={b} className="flex-row gap-2">
            <Text className="font-bold text-base text-ink">-</Text>
            <Text className="flex-1 font-regular text-base text-ink">{b}</Text>
          </View>
        ))}
        <Text className="font-regular text-base text-ink">{cue.explain}</Text>
      </View>
    ) : null;
  } else if (stage.kind === "thinking") {
    body = (
      <View className="items-center gap-3 py-10">
        <Mascot mood="think" size={88} />
        <Text className="text-center font-bold text-xl text-ink">{t("speaking.thinkingTitle")}</Text>
        <Text className="text-center font-regular text-base text-muted">{t("speaking.thinkingHint")}</Text>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  } else {
    body = (
      <View className="items-center gap-3 py-6">
        <Mascot mood="celebrate" size={88} />
        <Text className="text-center font-bold text-xl text-ink">{t("speaking.allRecorded")}</Text>
        <Text className="text-center font-regular text-base text-muted">
          {t("speaking.recordings", { count: recordings.length, time: formatClock(recordings.reduce((sum, r) => sum + r.durationSeconds, 0)) })}
          {freeDiagnostic ? "" : ` ${t("speaking.usesCredit", { credits })}`}
        </Text>
      </View>
    );
  }

  const voiceArea =
    stage.kind === "cue" ? (
      <View className="items-center gap-2 rounded-card bg-field p-4">
        <LevelBars level={rec.metering ?? -60} active={recording} />
        <Text className="font-medium text-sm text-ink">{recording ? t("speaking.recordingAt", { time: formatClock((rec.durationMillis ?? 0) / 1000) }) : t("speaking.paused")}</Text>
      </View>
    ) : null;

  // Part tabs fill as the test goes (Part 1 by question, Part 2 once recorded).
  const partFill = (p: Part) => {
    if (recordings.some((r) => r.part === p)) return 1;
    if (stage.kind === "questions" && stage.part === p) {
      const n = questionsOf(p).length;
      return n ? stage.index / n : 0;
    }
    if ((stage.kind === "prep" || stage.kind === "cue") && p === 2) return stage.kind === "cue" ? 0.5 : 0.1;
    if (stage.kind === "thinking" && p === 3) return 0.05;
    return 0;
  };
  const currentPart: Part | null =
    stage.kind === "questions" ? stage.part : stage.kind === "prep" || stage.kind === "cue" ? 2 : stage.kind === "thinking" ? 3 : null;

  const pad = isTablet ? "px-8" : "px-4";
  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <View className={pad}>
        <Container width="form">
          <ExamTopBar
            title={partLabel}
            secondsLeft={clock}
            onExit={() => void confirmExit(stage.kind !== "intro")}
            right={stage.kind === "prep" ? <Pill tone="brand" label={t("speaking.prepare")} /> : undefined}
          />
        </Container>
      </View>
      {!onlyPart2 && stage.kind !== "intro" && stage.kind !== "done" ? (
        <View className={pad}>
          <Container width="form" className="flex-row gap-2 pb-3">
            {([1, 2, 3] as Part[]).map((p) => (
              <View key={p} className="flex-1 gap-1.5">
                <View className="h-1 overflow-hidden rounded-full bg-field">
                  <View className="h-full rounded-full bg-brand" style={{ width: `${Math.round(partFill(p) * 100)}%` }} />
                </View>
                <Text className={cn("text-center text-xs", currentPart === p ? "font-bold text-ink" : "font-medium text-muted")}>{t("speaking.partTab", { part: p })}</Text>
              </View>
            ))}
          </Container>
        </View>
      ) : null}
      <ScrollView
        ref={chat}
        className="flex-1"
        contentContainerClassName={pad}
        contentContainerStyle={{ paddingBottom: 24 }}
        onContentSizeChange={() => stage.kind === "questions" && chat.current?.scrollToEnd({ animated: true })}
      >
        <Container width="form" className="gap-4">
          {body}
          {voiceArea}
        </Container>
      </ScrollView>
      <View className="border-t border-line bg-paper px-4 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
        <Container width="form" className="gap-2">
          {error ? (
            <View className="gap-2">
              {error.code === "no_credits" || error.code === "pro_required" ? (
                <View className="flex-row items-center gap-2">
                  <Mascot mood="warn" size={44} />
                  <View className="flex-1">
                    <Notice text={error.message} />
                  </View>
                </View>
              ) : (
                <Notice text={error.message} />
              )}
              {error.code === "no_credits" || error.code === "pro_required" ? (
                <LinkButton label={t("speaking.seePro")} onPress={() => router.push({ pathname: "/paywall", params: { from: "speaking" } })} />
              ) : null}
            </View>
          ) : null}
          {stage.kind === "intro" ? <Button icon="mic" label={t("speaking.start")} onPress={() => void begin()} /> : null}
          {stage.kind === "prep" ? <Button label={t("speaking.ready")} onPress={() => setStage({ kind: "prep", left: 0 })} /> : null}
          {stage.kind === "questions" ? (
            <>
              <Text className="text-center font-regular text-xs text-muted">
                {stage.asking ? t("speaking.listenHint") : t("speaking.answerHint")}
              </Text>
              {stage.asking ? (
                <Button label={t("speaking.listeningButton")} icon="headset-outline" disabled onPress={() => undefined} />
              ) : (
                <Button
                  label={stage.index + 1 < questionsOf(stage.part).length ? t("speaking.next") : t("speaking.finishPart", { part: stage.part })}
                  onPress={() => void nextQuestion()}
                />
              )}
            </>
          ) : null}
          {stage.kind === "cue" ? (
            <View className="flex-row items-center justify-center">
              <Pressable
                onPress={() => void finishPart(2)}
                accessibilityRole="button"
                accessibilityLabel={t("speaking.stop")}
                className={cn("h-16 w-16 items-center justify-center rounded-full bg-coral active:opacity-80")}
              >
                <Ionicons name="stop" size={28} color={brand.white} />
              </Pressable>
            </View>
          ) : null}
          {stage.kind === "done" ? (
            <Button label={t("speaking.submit")} onPress={() => void submit()} />
          ) : null}
        </Container>
      </View>
    </View>
  );
}
