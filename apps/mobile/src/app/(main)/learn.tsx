// Learn (Bento design, screen 9). Skill chips, a blue "Continue" tile for the next lesson
// (your weak spots first), then the areas of that skill with how many lessons are done.
// Lessons and their locks come from the server (lib/lessons.ts).
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";

import { SkeletonTile } from "@/components/Skeleton";
import { Chip, ListCard, ListRow, PageTitle, ProgressBar, Screen, SectionLabel, Tile } from "@/components/ui";
import { LESSON_MODULES, type LessonModule, lessonAreas, nextLesson, useLessons } from "@/lib/lessons";
import { useWeaknesses } from "@/lib/practice";
import { useAppTheme } from "@/theme/useAppTheme";

export default function Learn() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const lessons = useLessons();
  const weak = useWeaknesses(5);
  const weakTags = (weak.data ?? []).map((w) => w.skill_tag);
  const all = lessons.data ?? [];
  // Start on the skill of the weakest tag that has a lesson, else Reading.
  const [picked, setPicked] = useState<LessonModule | null>(null);
  const module = picked ?? all.find((l) => l.skill_tag === weakTags[0])?.module ?? "reading";
  const areas = lessonAreas(all, module);
  const inModule = all.filter((l) => l.module === module);
  const next = nextLesson(all, module, weakTags);
  const chevron = <Ionicons name="chevron-forward" size={18} color={colors.muted} />;

  return (
    <Screen bottomInset={false}>
      <View className="px-1 pb-4 pt-2">
        <PageTitle title={t("learn.title")} subtitle={t("learn.subtitle")} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4 grow-0">
        <View className="flex-row gap-2">
          {LESSON_MODULES.map((m) => (
            <Chip key={m} label={t(`learn.modules.${m}`)} selected={m === module} onPress={() => setPicked(m)} />
          ))}
        </View>
      </ScrollView>

      {lessons.isPending ? (
        <View className="gap-3">
          <SkeletonTile lines={3} />
          <SkeletonTile lines={6} />
        </View>
      ) : lessons.isError ? (
        <Text className="px-1 font-regular text-sm text-danger">{t("learn.loadError")}</Text>
      ) : (
        <View className="gap-3">
          {next ? (
            <Tile
              tone="brand"
              onPress={() => router.push({ pathname: "/learn/[slug]", params: { slug: next.slug } })}
              label={`${t("learn.continue")}: ${next.title}`}
              className="gap-3"
            >
              <Text className="font-medium text-xs text-white/80">
                {inModule.some((l) => l.completed_at) ? t("learn.continue") : t("learn.startHere")} ·{" "}
                {t("learn.lessonOf", { n: inModule.indexOf(next) + 1, total: inModule.length })}
              </Text>
              <Text className="font-bold text-title text-white">{next.title}</Text>
              <View className="flex-row items-center justify-between">
                <Text className="flex-1 font-regular text-caption text-white/80" numberOfLines={2}>
                  {next.summary}
                </Text>
                <View className="ml-3 h-10 w-10 items-center justify-center rounded-full bg-white">
                  <Ionicons name="arrow-forward" size={20} color={colors.ink} />
                </View>
              </View>
            </Tile>
          ) : (
            <View className="rounded-card bg-card p-4">
              <Text className="font-regular text-body text-muted">{t("learn.allDone")}</Text>
            </View>
          )}

          <SectionLabel label={t(`learn.modules.${module}`)} />
          <ListCard>
            {areas.map((a, i) => (
              <ListRow
                key={a.area}
                title={a.area}
                subtitle={t("learn.doneOf", { done: a.done, total: a.lessons.length })}
                right={
                  <View className="flex-row items-center gap-3">
                    <View className="w-16">
                      <ProgressBar value={a.done / Math.max(1, a.lessons.length)} />
                    </View>
                    {chevron}
                  </View>
                }
                onPress={() => router.push({ pathname: "/learn/area", params: { module, area: a.area } })}
                last={i === areas.length - 1}
              />
            ))}
          </ListCard>
        </View>
      )}
    </Screen>
  );
}
