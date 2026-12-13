// One lesson (Bento design, screens 11 and 12). Six steps, one per page: what it is, the
// method, a worked example, the trap, Try 3 (marked on the server, with proof) and done.
// Locked lessons (free plan) stop after the method with a way to Pro. A lesson saved for
// offline (lib/offline.ts) opens with no connection; Try answers then wait on the device and
// are marked by the server when the app is back online.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { SkeletonPage } from "@/components/Skeleton";
import { Button, Card, Notice, ProgressBar, Screen, TopBar } from "@/components/ui";
import { checkLessonItem, type Lesson, type TryResult, useCompleteLesson, useLesson } from "@/lib/lessons";
import { haptic } from "@/lib/motion";
import { queueLessonAnswer, queueLessonFinish } from "@/lib/offline";
import { isNetworkError } from "@/lib/offlineQueue";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

type Step = "what" | "method" | "example" | "trap" | "try" | "done";
const FULL: Step[] = ["what", "method", "example", "trap", "try", "done"];

function Numbered({ items }: { items: string[] }) {
  return (
    <View className="gap-3">
      {items.map((s, i) => (
        <View key={i} className="flex-row gap-3">
          <View className="h-7 w-7 items-center justify-center rounded-full bg-brand-soft">
            <Text className="font-bold text-xs text-brand-text">{i + 1}</Text>
          </View>
          <Text className="flex-1 font-regular text-body text-ink">{s}</Text>
        </View>
      ))}
    </View>
  );
}

function Label({ text }: { text: string }) {
  return <Text className="font-semibold text-xs uppercase tracking-wide text-muted">{text}</Text>;
}

/** Highlights the proof sentence inside a passage with the yellow marker. */
function Marked({ passage, proof }: { passage: string; proof: string | null }) {
  const at = proof ? passage.indexOf(proof) : -1;
  if (!proof || at < 0) return <Text className="font-regular text-body text-ink">{passage}</Text>;
  return (
    <Text className="font-regular text-body text-ink">
      {passage.slice(0, at)}
      <Text className="bg-marker">{proof}</Text>
      {passage.slice(at + proof.length)}
    </Text>
  );
}

function TryStep({ lesson, onFinished }: { lesson: Lesson; onFinished: (offlineAnswers: number) => void }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [result, setResult] = useState<TryResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Answers saved on the device because there was no connection.
  const [pending, setPending] = useState(false);
  const [offlineCount, setOfflineCount] = useState(0);
  const item = lesson.items[index];
  const last = index === lesson.items.length - 1;

  async function check() {
    if (!choice) return;
    setBusy(true);
    setError(null);
    try {
      const r = await checkLessonItem(item.id, choice);
      setResult(r);
      haptic.result(r.correct);
    } catch (e) {
      if (isNetworkError(e)) {
        await queueLessonAnswer(lesson.slug, lesson.title, item.id, choice);
        setPending(true);
        setOfflineCount((n) => n + 1);
      } else setError(t("learn.tryError"));
    } finally {
      setBusy(false);
    }
  }

  function next() {
    if (last) return onFinished(offlineCount);
    setIndex(index + 1);
    setChoice(null);
    setResult(null);
    setPending(false);
  }

  return (
    <View className="gap-4">
      <Text className="font-medium text-caption text-muted">{t("learn.questionOf", { n: index + 1, total: lesson.items.length })}</Text>
      {item.passage ? (
        <Card tone="soft" className="gap-2">
          <Label text={t("learn.passage")} />
          <Marked passage={item.passage} proof={result?.proof ?? null} />
        </Card>
      ) : null}
      <Text className="font-semibold text-heading text-ink">{item.prompt}</Text>
      <View className="gap-2">
        {item.options.map((o) => {
          const picked = choice === o;
          const isAnswer = result && o.toLowerCase() === result.answer.toLowerCase();
          const wrongPick = result && picked && !result.correct;
          return (
            <Pressable
              key={o}
              disabled={!!result || pending}
              onPress={() => setChoice(o)}
              accessibilityRole="radio"
              accessibilityState={{ checked: picked }}
              accessibilityLabel={o}
              className={cn(
                "min-h-[52px] flex-row items-center gap-3 rounded-field border-2 px-4 py-3",
                isAnswer ? "border-success bg-success/10" : wrongPick ? "border-danger bg-danger/10" : picked ? "border-brand bg-brand-soft" : "border-line bg-card",
              )}
            >
              <Text className="flex-1 font-medium text-[15px] text-ink">{o}</Text>
              {isAnswer ? <Ionicons name="checkmark-circle" size={20} color="#0B7A3E" /> : null}
            </Pressable>
          );
        })}
      </View>
      {result ? (
        <Card tone="soft" className="gap-2">
          <View className="flex-row items-center gap-2">
            <Mascot mood={result.correct ? "correct" : "oops"} size={44} />
            <Text className={cn("flex-1 font-bold text-[16px]", result.correct ? "text-success" : "text-danger")}>
              {result.correct ? t("learn.right") : t("learn.notQuite", { answer: result.answer })}
            </Text>
          </View>
          <Text className="font-regular text-body text-ink">{result.explanation}</Text>
          {result.proof && !item.passage ? (
            <Text className="font-regular text-caption text-muted">
              {t("learn.proof")}: <Text className="bg-marker text-ink">{result.proof}</Text>
            </Text>
          ) : null}
        </Card>
      ) : null}
      {pending ? (
        <View className="flex-row items-start gap-3 rounded-card bg-brand-soft p-4">
          <Ionicons name="cloud-upload-outline" size={20} color={colors.accentText} />
          <Text className="flex-1 font-regular text-body text-ink">{t("learn.savedOffline")}</Text>
        </View>
      ) : null}
      {error ? <Notice text={error} /> : null}
      {result || pending ? (
        <Button label={last ? t("learn.finish") : t("learn.nextQuestion")} onPress={next} />
      ) : (
        <Button label={t("learn.check")} onPress={() => void check()} disabled={!choice} loading={busy} />
      )}
    </View>
  );
}

export default function LessonScreen() {
  const { t } = useTranslation();
  // `drill`: today's roadmap drill when opened from the session, so finishing it ticks the step.
  const { slug, drill } = useLocalSearchParams<{ slug: string; drill?: string }>();
  const lesson = useLesson(slug);
  const complete = useCompleteLesson();
  const qc = useQueryClient();
  const [stepIndex, setStepIndex] = useState(0);
  const [score, setScore] = useState<{ correct: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offlineDone, setOfflineDone] = useState(false);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/learn"));

  if (!lesson.data) {
    return (
      <Screen width="form" tone="paper">
        <TopBar onBack={close} />
        {lesson.isError ? <Notice text={t("learn.loadError")} /> : <SkeletonPage tiles={3} />}
      </Screen>
    );
  }

  const l = lesson.data;
  const steps: Step[] = l.locked ? ["what", "method"] : FULL;
  const step = steps[stepIndex];
  const total = FULL.length;
  const nextName = steps[stepIndex + 1] ? t(`learn.steps.${steps[stepIndex + 1]}`) : null;

  async function finishOffline() {
    await queueLessonFinish(l.slug, l.title);
    setOfflineDone(true);
    setStepIndex(steps.indexOf("done"));
  }

  async function finish(offlineAnswers: number) {
    setError(null);
    // Some answers aren't marked yet, so the server can't finish the lesson now.
    if (offlineAnswers > 0) return finishOffline();
    try {
      const r = await complete.mutateAsync(l.slug);
      setScore({ correct: r.correct, total: r.total });
      void qc.invalidateQueries({ queryKey: ["lesson", l.slug] });
      haptic.result(r.correct * 2 >= r.total);
      setStepIndex(steps.indexOf("done"));
    } catch (e) {
      if (isNetworkError(e)) await finishOffline();
      else setError(t("learn.tryError"));
    }
  }

  let content;
  if (step === "what") {
    content = (
      <View className="gap-4">
        <Text className="font-regular text-body text-ink">{l.body.what.text}</Text>
        <Card tone="soft" className="gap-1.5">
          <Label text={t("learn.exampleLabel")} />
          <Text className="font-regular text-body text-ink">{l.body.what.example}</Text>
        </Card>
      </View>
    );
  } else if (step === "method") {
    content = (
      <View className="gap-4">
        <Numbered items={l.body.method} />
        {l.locked ? (
          <Card tone="soft" className="gap-3">
            <Text className="font-bold text-heading text-ink">{t("learn.lockedTitle")}</Text>
            <Text className="font-regular text-body text-muted">{t("learn.lockedBody")}</Text>
            <Button label={t("learn.seePro")} onPress={() => router.push({ pathname: "/paywall", params: { from: "learn" } })} />
          </Card>
        ) : null}
      </View>
    );
  } else if (step === "example" && l.body.example) {
    content = (
      <View className="gap-4">
        <Card tone="soft">
          <Text className="font-regular text-body text-ink">{l.body.example.intro}</Text>
        </Card>
        <Numbered items={l.body.example.steps} />
        <View className="gap-1.5 rounded-card bg-brand-soft p-4">
          <Text className="font-semibold text-xs uppercase tracking-wide text-brand-text">{t("learn.answerLabel")}</Text>
          <Text className="font-semibold text-body text-ink">{l.body.example.answer}</Text>
        </View>
      </View>
    );
  } else if (step === "trap") {
    content = (
      <View className="flex-row gap-3 rounded-card bg-marker/60 p-4">
        <Ionicons name="warning-outline" size={22} color="#15171C" />
        <View className="flex-1 gap-1">
          <Text className="font-bold text-[16px] text-ink">{t("learn.trapLead")}</Text>
          <Text className="font-regular text-body text-ink">{l.body.trap}</Text>
        </View>
      </View>
    );
  } else if (step === "try") {
    content = <TryStep lesson={l} onFinished={(n) => void finish(n)} />;
  } else {
    content = (
      <View className="items-center gap-4 pt-4">
        <Mascot mood="graduate" size={120} />
        <Text className="font-bold text-title text-ink">{t("learn.resultTitle")}</Text>
        {score ? <Text className="font-semibold text-heading text-ink">{t("learn.resultScore", score)}</Text> : null}
        <Text className="text-center font-regular text-body text-muted">{offlineDone ? t("learn.offlineDone") : t("learn.resultFirst")}</Text>
      </View>
    );
  }

  const footer =
    step === "try" ? undefined : step === "done" ? (
      <View className="gap-2">
        <Button
          label={t("learn.drillNext")}
          onPress={() =>
            drill
              ? router.replace({ pathname: "/test/[id]", params: { id: drill, context: "drill" } })
              : router.replace({ pathname: "/drills", params: { tag: l.skill_tag } })
          }
        />
        <Button variant="outline" label={t("learn.backToLearn")} onPress={() => router.replace("/learn")} />
      </View>
    ) : nextName ? (
      <Button
        label={step === "trap" ? t("learn.startTry") : t("learn.next", { name: nextName.toLowerCase() })}
        onPress={() => setStepIndex(stepIndex + 1)}
      />
    ) : null;

  return (
    <Screen width="form" tone="paper" footer={footer}>
      <TopBar
        onBack={stepIndex > 0 && step !== "done" ? () => setStepIndex(stepIndex - 1) : close}
        right={
          <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={t("common.close")} hitSlop={8}>
            <Ionicons name="close" size={22} color="#15171C" />
          </Pressable>
        }
      />
      <View className="gap-2 pb-5">
        <ProgressBar value={(FULL.indexOf(step) + 1) / total} />
        <Text className="pt-2 font-medium text-caption text-brand-text">
          {t("learn.stepOf", { n: FULL.indexOf(step) + 1, total, name: t(`learn.steps.${step}`) })}
        </Text>
        <Text className="font-bold text-title text-ink">{l.title}</Text>
      </View>
      {content}
      {error ? (
        <View className="pt-3">
          <Notice text={error} />
        </View>
      ) : null}
    </Screen>
  );
}
