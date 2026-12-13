// PRD Flow 2 + Stitch Screen 2: the 15-minute band check. Four mini tasks in exam order;
// when all four are done, the band reveal shows the starting band, one band per skill and
// the top weaknesses, then builds the first daily roadmap.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { Grid } from "@/components/layout";
import { Mascot } from "@/components/Mascot";
import { Button, Card, IconButton, PageTitle, Pill, ProgressBar, Screen, SectionLabel, Tag } from "@/components/ui";
import { officialBand } from "@/lib/exam";
import { useWeaknesses } from "@/lib/practice";
import { daysUntil, useProfile } from "@/lib/profile";
import { goHomeAfterProgress } from "@/lib/savePrompt";
import { MODULE_LABEL, tagLabel } from "@/lib/tags";
import { BAND_CHECK_ORDER, useBandCheck, useTestsBySlug } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAuthStore, useIsGuest } from "@/store/useAuthStore";
import { useAppTheme } from "@/theme/useAppTheme";

const STEP_INFO = {
  listening: { icon: "headset", about: "1 short recording, 5 questions" },
  reading: { icon: "book", about: "1 short passage, 5 questions" },
  writing: { icon: "create", about: "1 opinion question, 100 words" },
  speaking: { icon: "mic", about: "1 cue card, speak for 1 minute" },
} as const;

export default function BandCheck() {
  const { colors } = useAppTheme();
  const qc = useQueryClient();
  const { data: profile } = useProfile();
  const userId = useAuthStore((st) => st.session?.user.id);
  const guest = useIsGuest();
  const done = useBandCheck();
  const tests = useTestsBySlug(BAND_CHECK_ORDER.map((s) => s.slug));
  const weaknesses = useWeaknesses(3);
  const results = done.data ?? {};
  const finished = BAND_CHECK_ORDER.every((s) => results[s.module]);
  const next = BAND_CHECK_ORDER.find((s) => !results[s.module]);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/home"));

  function start(slug: string) {
    const t = tests.data?.[slug];
    if (t) router.push({ pathname: "/test/[id]", params: { id: t.id, context: "diagnostic" } });
  }

  if (!finished) {
    const count = BAND_CHECK_ORDER.filter((s) => results[s.module]).length;
    return (
      <Screen
        width="form"
        footer={
          next ? (
            <Button
              variant="primary"
              label={count === 0 ? "Start band check" : `Continue: ${MODULE_LABEL[next.module]}`}
              onPress={() => start(next.slug)}
              loading={tests.isPending}
            />
          ) : undefined
        }
      >
        <View className="h-16 flex-row items-center">
          <IconButton icon="close" label="Close" onPress={back} />
        </View>
        <View className="gap-6">
          <PageTitle title="Band check" subtitle="About 15 minutes. Your answers build your first daily plan." />
          <View className="gap-2">
            <ProgressBar value={count / 4} />
            <Text className="font-medium text-sm text-muted">{count} of 4 done</Text>
          </View>
          <View className="gap-3">
            {BAND_CHECK_ORDER.map((s, i) => {
              const r = results[s.module];
              const info = STEP_INFO[s.module];
              const isNext = next?.module === s.module;
              return (
                <Pressable
                  key={s.module}
                  disabled={!!r}
                  onPress={() => start(s.slug)}
                  accessibilityRole="button"
                  accessibilityLabel={`${MODULE_LABEL[s.module]}${r ? `, done, band ${r.overall_band}` : ""}`}
                  className={cn(
                    "flex-row items-center gap-3 rounded-card border-2 bg-card p-4",
                    isNext ? "border-brand" : "border-line",
                  )}
                >
                  <View className={cn("h-11 w-11 items-center justify-center rounded-full", r ? "bg-brand-soft" : "bg-field")}>
                    {r ? (
                      <Ionicons name="checkmark" size={22} color="#242424" />
                    ) : (
                      <Ionicons name={info.icon} size={20} color={colors.ink} />
                    )}
                  </View>
                  <View className="flex-1">
                    <Text className="font-bold text-base text-ink">
                      {i + 1}. {MODULE_LABEL[s.module]}
                    </Text>
                    <Text className="font-regular text-sm text-muted">{info.about}</Text>
                  </View>
                  {r ? <Tag tone="brand" label={`Band ${r.overall_band.toFixed(1)}`} /> : isNext ? <Tag tone="neutral" label="Next" /> : null}
                </Pressable>
              );
            })}
          </View>
          <Text className="font-regular text-xs text-muted">
            The band check is free and does not use your AI credits. You can stop and come back at any time.
          </Text>
        </View>
      </Screen>
    );
  }

  const bands = BAND_CHECK_ORDER.map((s) => results[s.module]!.overall_band);
  const start_band = officialBand(bands);
  const target = profile?.target_band ?? 7;
  const days = daysUntil(profile?.exam_date ?? null);

  return (
    <Screen
      width="form"
      footer={
        <Button
          variant="primary"
          label="Generate My Daily Roadmap"
          onPress={() => {
            void qc.invalidateQueries({ queryKey: ["roadmap"] });
            void goHomeAfterProgress(userId, guest);
          }}
        />
      }
    >
      <View className="h-16 flex-row items-center justify-end">
        <IconButton icon="close" label="Close" onPress={() => router.replace("/home")} />
      </View>
      <View className="gap-5">
        <View className="items-center gap-3 rounded-card bg-charcoal p-6">
          <Mascot mood="celebrate" size={100} glow />
          <Text className="font-bold text-3xl text-white">Your Starting Band: {start_band.toFixed(1)}</Text>
          <Pill tone="brand" label={`Target: ${target.toFixed(1)}${days !== null ? ` in ${days} days` : ""}`} />
        </View>
        <Grid>
          {BAND_CHECK_ORDER.map((s, i) => {
            const b = bands[i];
            const weak = b < target - 0.5;
            return (
              <Card key={s.module} className="flex-1 gap-2">
                <Text className="font-medium text-sm text-muted">{MODULE_LABEL[s.module]}</Text>
                <Text className="font-bold text-2xl text-ink">{b.toFixed(1)}</Text>
                {weak ? <Tag tone="brand" label="Needs focus" /> : <ProgressBar value={b / 9} tone="brand" />}
              </Card>
            );
          })}
        </Grid>
        <Card className="gap-3">
          <SectionLabel label={`Top ${Math.max(1, weaknesses.data?.length ?? 0)} weaknesses found`} />
          {(weaknesses.data ?? []).length === 0 ? (
            <Text className="font-regular text-sm text-muted">No clear weak spots yet. Keep practising to sharpen your plan.</Text>
          ) : (
            weaknesses.data!.map((w) => (
              <View key={w.skill_tag} className="flex-row items-center justify-between gap-2">
                <Text className="flex-1 font-medium text-base text-ink">{tagLabel(w.skill_tag)}</Text>
                <Tag tone="neutral" label={`${Math.round(w.accuracy_percent)}% accuracy`} />
              </View>
            ))
          )}
        </Card>
        <Text className="text-center font-regular text-xs text-muted">
          An estimate from short tasks, not an official IELTS score.
        </Text>
      </View>
    </Screen>
  );
}
