// The marking queue for human markers (Examiner Review, PREMIUM_PLAN.md 5.8). Only accounts
// in public.examiners can open it: the server refuses everyone else. Reviews show the task
// and the deadline, never who asked.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { SkeletonPage } from "@/components/Skeleton";
import { ListCard, ListRow, Notice, PageTitle, Screen, Tag, TopBar } from "@/components/ui";
import { useExaminerQueue, useIsExaminer } from "@/lib/examinerReview";
import { useAppTheme } from "@/theme/useAppTheme";

function hoursLeft(due: string): number {
  return Math.round((new Date(due).getTime() - Date.now()) / 3_600_000);
}

export default function ExaminerQueue() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const isExaminer = useIsExaminer();
  const queue = useExaminerQueue();
  const back = () => (router.canGoBack() ? router.back() : router.replace("/profile"));

  if (isExaminer.isPending || (isExaminer.data && queue.isPending)) return <SkeletonPage />;

  const items = queue.data ?? [];
  return (
    <Screen width="form">
      <TopBar onBack={back} />
      <View className="gap-5 pt-2">
        <PageTitle title={t("examiner.queueTitle")} subtitle={t("examiner.queueSub")} />
        {!isExaminer.data ? <Notice text={t("examiner.notMarker")} /> : null}
        {isExaminer.data && queue.isError ? <Notice text={t("examiner.error")} /> : null}
        {isExaminer.data && !queue.isError && items.length === 0 ? (
          <Text className="font-regular text-body text-muted">{t("examiner.empty")}</Text>
        ) : null}
        {items.length ? (
          <ListCard>
            {items.map((q, i) => {
              const left = hoursLeft(q.due_at);
              return (
                <ListRow
                  key={q.id}
                  icon={q.module === "writing" ? "create-outline" : "mic-outline"}
                  tone={q.mine ? "brand" : "neutral"}
                  title={q.title ?? t(`examiner.module.${q.module}`)}
                  subtitle={left >= 0 ? t("examiner.dueIn", { count: left }) : t("examiner.late", { count: -left })}
                  right={
                    <View className="flex-row items-center gap-2">
                      {q.mine ? <Tag label={t("examiner.yours")} tone="brand" /> : null}
                      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                    </View>
                  }
                  onPress={() => router.push({ pathname: "/examiner/[id]", params: { id: q.id } })}
                  last={i === items.length - 1}
                />
              );
            })}
          </ListCard>
        ) : null}
      </View>
    </Screen>
  );
}
