// Today's session (Bento design, screen 6). The three steps of today's roadmap in order:
// the lesson for your weak spot then its drill, today's Writing or Speaking task, then
// vocabulary review. The one black pill continues with the next step; any unfinished step
// can be swapped once.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { SkeletonPage } from "@/components/Skeleton";
import { Button, LinkButton, Notice, PageTitle, Screen, Tag, TopBar } from "@/components/ui";
import { useLessons } from "@/lib/lessons";
import { minutesLeft, openStep, type SessionStep, sessionSteps, useSwapStep, useVocabReview } from "@/lib/session";
import { tagLabel } from "@/lib/tags";
import { useRoadmap } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";

function StepCard({ step, swapping, onSwap }: { step: SessionStep; swapping: boolean; onSwap: () => void }) {
  const { t } = useTranslation();
  const { task } = step;
  const title =
    step.kind === "lesson" && step.lesson
      ? step.lesson.title
      : step.kind === "review"
        ? t(step.done ? "session.wordsReviewed" : "session.wordsToReview", { count: step.cards })
        : step.kind === "drill" && task.skill_tag
          ? tagLabel(task.skill_tag)
          : task.title;
  const sub =
    step.kind === "lesson"
      ? t("session.lessonThenDrill")
      : step.kind === "drill"
        ? t("session.drillSub", { skill: task.title })
        : step.kind === "practice"
          ? t("session.practiceSub", { module: t(`skills.${task.module}`) })
          : step.kind === "review"
            ? t("session.reviewSub")
            : t("session.vocabDrillSub");
  const now = step.state === "now";
  return (
    <Pressable
      onPress={() => openStep(step)}
      accessibilityRole="button"
      accessibilityLabel={`${step.slot}. ${t(`session.kinds.${step.kind}`)}, ${t(`session.stepState.${step.state}`)}. ${title}`}
      className={cn(
        "gap-2 rounded-card border-2 p-4 active:opacity-90",
        now ? "border-brand bg-brand-soft" : "border-transparent bg-field",
      )}
    >
      <View className="flex-row items-center gap-2">
        <Text className={cn("flex-1 font-semibold text-xs", now ? "text-brand-text" : "text-muted")}>
          {step.slot} · {t(`session.kinds.${step.kind}`)} · {t(`session.stepState.${step.state}`)}
        </Text>
        {step.done ? (
          <Ionicons name="checkmark-circle" size={20} color={brand.success} />
        ) : (
          <Text className="font-regular text-xs text-muted">{t("session.minutes", { count: step.minutes })}</Text>
        )}
      </View>
      <Text className={cn("font-bold text-heading", step.done ? "text-muted line-through" : "text-ink")}>{title}</Text>
      <Text className={cn("font-regular text-caption", now ? "text-brand-text" : "text-muted")}>{sub}</Text>
      {swapping && step.canSwap ? (
        <View className="flex-row pt-1">
          <Pressable onPress={onSwap} accessibilityRole="button" accessibilityLabel={t("session.swapPick", { n: step.slot })} className="rounded-full bg-card px-3 py-1.5">
            <Text className="font-semibold text-xs text-ink">{t("session.swapPick", { n: step.slot })}</Text>
          </Pressable>
        </View>
      ) : null}
    </Pressable>
  );
}

export default function Session() {
  const { t } = useTranslation();
  const roadmap = useRoadmap();
  const lessons = useLessons();
  const vocab = useVocabReview();
  const swap = useSwapStep();
  const [swapping, setSwapping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/home"));

  // Coming back from a step: refresh the ticks and the cards that are due.
  const { refetch: refetchRoadmap } = roadmap;
  const { refetch: refetchVocab } = vocab;
  const { refetch: refetchLessons } = lessons;
  useFocusEffect(
    useCallback(() => {
      void refetchRoadmap();
      void refetchVocab();
      void refetchLessons();
    }, [refetchRoadmap, refetchVocab, refetchLessons]),
  );

  if (!roadmap.data || lessons.isPending || vocab.isPending) {
    return (
      <Screen width="form" tone="paper">
        <TopBar onBack={back} />
        {roadmap.isError ? <Notice text={t("session.loadError")} /> : <SkeletonPage tiles={3} />}
      </Screen>
    );
  }

  const steps = sessionSteps(roadmap.data.tasks, lessons.data ?? [], vocab.data?.due_total ?? 0, vocab.data?.reviewed_today ?? 0);
  const next = steps.find((s) => s.state === "now");
  const left = minutesLeft(steps);

  async function doSwap(slot: number) {
    setError(null);
    try {
      await swap.mutateAsync(slot);
      setSwapping(false);
    } catch {
      setError(t("session.swapError"));
    }
  }

  const name = next
    ? next.kind === "lesson" || next.kind === "drill" || next.kind === "practice"
      ? t(`skills.${next.task.module}`)
      : t("session.kinds.review")
    : "";
  const footer = next ? (
    <Button
      label={steps.some((s) => s.done) ? t("session.continue", { name }) : t("session.start", { name })}
      onPress={() => openStep(next)}
    />
  ) : (
    <Button label={t("session.allDone")} onPress={() => router.replace("/session/done")} />
  );

  return (
    <Screen width="form" tone="paper" footer={footer}>
      <TopBar onBack={back} right={left > 0 ? <Tag label={t("session.minutes", { count: left })} /> : undefined} />
      <View className="px-1 pb-4">
        <PageTitle title={t("session.title")} subtitle={t("session.subtitle")} />
      </View>
      <View className="gap-3">
        {steps.map((s) => (
          <StepCard key={s.slot} step={s} swapping={swapping} onSwap={() => void doSwap(s.slot)} />
        ))}
      </View>
      {error ? (
        <View className="pt-3">
          <Notice text={error} />
        </View>
      ) : null}
      {steps.some((s) => s.canSwap) ? (
        <View className="items-center pt-4">
          <LinkButton tone="muted" label={swapping ? t("common.cancel") : t("session.swap")} onPress={() => setSwapping(!swapping)} />
        </View>
      ) : null}
    </Screen>
  );
}
