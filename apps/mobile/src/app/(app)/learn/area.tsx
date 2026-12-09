// One area of the syllabus (Bento design, screen 10), e.g. Reading · Question types.
// Each lesson shows its minutes, a tick when done, "your weak spot" in blue, or Pro.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { SkeletonTile } from "@/components/Skeleton";
import { ListCard, PageTitle, Screen, Tag, TopBar } from "@/components/ui";
import { LESSON_MODULES, type LessonModule, lessonAreas, useLessons } from "@/lib/lessons";
import { useWeaknesses } from "@/lib/practice";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

export default function LessonArea() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ module?: string; area?: string }>();
  const module = (LESSON_MODULES as string[]).includes(params.module ?? "") ? (params.module as LessonModule) : "reading";
  const lessons = useLessons();
  const weak = useWeaknesses(3);
  const weakTags = new Set((weak.data ?? []).map((w) => w.skill_tag));
  const area = lessonAreas(lessons.data ?? [], module).find((a) => a.area === params.area);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/learn"));
  const avg = area ? Math.round(area.lessons.reduce((s, l) => s + l.minutes, 0) / Math.max(1, area.lessons.length)) : 5;

  return (
    <Screen width="form">
      <TopBar onBack={back} />
      <View className="px-1 pb-4">
        <Text className="font-medium text-caption text-muted">{t(`learn.modules.${module}`)}</Text>
        <PageTitle
          title={params.area ?? ""}
          subtitle={area ? t("learn.doneOfMinutes", { done: area.done, total: area.lessons.length, minutes: avg }) : undefined}
        />
      </View>

      {lessons.isPending ? (
        <SkeletonTile lines={6} />
      ) : !area ? (
        <Text className="px-1 font-regular text-sm text-danger">{t("learn.loadError")}</Text>
      ) : (
        <ListCard>
          {area.lessons.map((l, i) => {
            const focus = weakTags.has(l.skill_tag) && !l.completed_at;
            return (
              <Pressable
                key={l.slug}
                onPress={() => router.push({ pathname: "/learn/[slug]", params: { slug: l.slug } })}
                accessibilityRole="button"
                accessibilityLabel={`${l.title}. ${l.completed_at ? t("learn.done") : l.locked ? t("learn.pro") : t("learn.minutes", { count: l.minutes })}`}
                className={cn(
                  "min-h-[64px] flex-row items-center gap-3 px-4 py-3 active:bg-field",
                  i < area.lessons.length - 1 && "border-b border-line",
                  focus && "bg-brand-soft",
                )}
              >
                <View
                  className={cn(
                    "h-8 w-8 items-center justify-center rounded-full",
                    l.completed_at ? "bg-success" : focus ? "bg-brand" : "bg-field",
                  )}
                >
                  {l.completed_at ? (
                    <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                  ) : (
                    <Text className={cn("font-bold text-xs", focus ? "text-white" : "text-muted")}>{i + 1}</Text>
                  )}
                </View>
                <View className="flex-1">
                  <Text className={cn("font-semibold text-[15px]", focus ? "text-brand-text" : "text-ink")}>{l.title}</Text>
                  <Text className={cn("mt-0.5 font-regular text-[13px]", focus ? "text-brand-text" : "text-muted")}>
                    {focus ? t("learn.weakSpot") : l.completed_at && l.try_score != null ? `${l.try_score}/${l.try_total}` : l.summary}
                  </Text>
                </View>
                {l.locked ? (
                  <Tag label={t("learn.pro")} />
                ) : (
                  <Text className="font-regular text-caption text-muted">{t("learn.minutes", { count: l.minutes })}</Text>
                )}
                <Ionicons name="chevron-forward" size={18} color={colors.muted} />
              </Pressable>
            );
          })}
        </ListCard>
      )}
    </Screen>
  );
}
