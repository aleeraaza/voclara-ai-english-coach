// Session done (Bento design, screen 8). The streak, time spent today, steps done, and how
// the weak spot from step 1 stands now. Pip celebrates here; no band score sits beside him.
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { SkeletonPage } from "@/components/Skeleton";
import { Button, Card, ProgressBar, Screen } from "@/components/ui";
import { minutesToday } from "@/lib/session";
import { useRecentAttempts, useWeaknesses } from "@/lib/practice";
import { useProfile } from "@/lib/profile";
import { tagLabel } from "@/lib/tags";
import { maybeAskForReview } from "@/lib/review";
import { goHomeAfterProgress } from "@/lib/savePrompt";
import { useRoadmap } from "@/lib/tests";
import { useAuthStore, useIsGuest } from "@/store/useAuthStore";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card tone="soft" className="flex-1 gap-1">
      <Text className="font-regular text-caption text-muted">{label}</Text>
      <Text className="font-bold text-title text-ink">{value}</Text>
    </Card>
  );
}

export default function SessionDone() {
  const { t } = useTranslation();
  const { data: profile } = useProfile();
  const userId = useAuthStore((st) => st.session?.user.id);
  const guest = useIsGuest();
  const roadmap = useRoadmap();
  const attempts = useRecentAttempts(40);
  const weak = useWeaknesses(20);

  // A finished day on a streak is the moment to ask for a Play Store rating (lib/review.ts
  // spaces and limits the asks). Once per visit to this screen.
  const asked = useRef(false);
  const finished = !!roadmap.data?.is_completed;
  const streak = profile?.streak_count ?? 0;
  useEffect(() => {
    if (!finished || asked.current) return;
    asked.current = true;
    void maybeAskForReview(streak);
  }, [finished, streak]);

  if (!profile || !roadmap.data) {
    return (
      <Screen width="form" tone="paper">
        <SkeletonPage tiles={2} />
      </Screen>
    );
  }

  const tasks = roadmap.data.tasks;
  const focusTag = tasks.find((x) => x.kind === "micro")?.skill_tag ?? null;
  const focus = focusTag ? (weak.data ?? []).find((w) => w.skill_tag === focusTag) : undefined;
  const minutes = minutesToday(attempts.data ?? []);

  return (
    <Screen
      width="form"
      tone="paper"
      footer={<Button label={t("session.backToToday")} onPress={() => void goHomeAfterProgress(userId, guest)} />}
    >
      <View className="items-center gap-3 pb-6 pt-8">
        <Mascot mood="celebrate" size={128} />
        <Text className="font-bold text-display text-ink">{t("session.doneTitle")}</Text>
        {profile.streak_count > 0 ? (
          <Text className="font-regular text-body text-muted">{t("session.streak", { count: profile.streak_count })}</Text>
        ) : null}
      </View>

      <View className="flex-row gap-3">
        <Stat label={t("session.time")} value={minutes > 0 ? t("session.minutes", { count: minutes }) : "–"} />
        <Stat label={t("session.steps")} value={t("session.stepsValue", { done: roadmap.data.completed_count, total: tasks.length })} />
      </View>

      {focus ? (
        <Card tone="soft" className="mt-3 gap-2">
          <Text className="font-regular text-caption text-muted">{t("session.focus")}</Text>
          <Text className="font-bold text-heading text-ink">{tagLabel(focus.skill_tag)}</Text>
          <ProgressBar value={focus.accuracy_percent / 100} />
          <Text className="font-regular text-caption text-brand-text">{t("session.focusNow", { percent: Math.round(focus.accuracy_percent) })}</Text>
        </Card>
      ) : null}

      <Text className="pt-5 text-center font-regular text-caption text-muted">{t("session.tomorrow")}</Text>
    </Screen>
  );
}
