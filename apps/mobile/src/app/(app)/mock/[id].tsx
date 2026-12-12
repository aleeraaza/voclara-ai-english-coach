// A mock exam in progress, and its summary once all four skills are in (PRD Flow 5,
// PREMIUM_PLAN.md 5.7). The overall band and each skill's band come from the server (PRD 10.3
// rounding); lib/mockReport.ts compares them with the target and picks the next focus.
// No Pip on this screen: it shows band scores.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { SkeletonPage } from "@/components/Skeleton";
import { Button, Card, LinkButton, PageTitle, ProgressBar, Screen, SectionLabel, Tag, Tile, TopBar } from "@/components/ui";
import { type MockModule, mockReport, type SkillResult } from "@/lib/mockReport";
import { useProfile } from "@/lib/profile";
import { MOCK_ORDER, useMock, useMockAttempts, useTestsBySlug } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

const signed = (n: number) => `${n > 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}`;

export default function MockSessionScreen() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const mock = useMock(id);
  const attempts = useMockAttempts(id);
  const tests = useTestsBySlug(MOCK_ORDER.map((m) => m.slug));
  const { data: profile } = useProfile();
  const m = mock.data;
  const skill = (module: string) => t(`learn.modules.${module as MockModule}`);
  const back = () => router.replace("/mock");

  if (mock.isPending || tests.isPending) return <SkeletonPage />;
  if (!m) {
    return (
      <Screen width="form">
        <TopBar onBack={back} />
        <Text className="pt-20 text-center font-regular text-base text-muted">{t("mock.notFound")}</Text>
      </Screen>
    );
  }

  const complete = !!m.completed_at;
  const next = MOCK_ORDER.find((s) => m.bands[s.module] === undefined);
  const doneCount = MOCK_ORDER.filter((s) => m.bands[s.module] !== undefined).length;

  function open(slug: string) {
    const test = tests.data?.[slug];
    if (test) router.push({ pathname: "/test/[id]", params: { id: test.id, context: "mock", mock: m!.id } });
  }
  const review = (s: SkillResult) => s.attemptId && router.push({ pathname: "/review/[id]", params: { id: s.attemptId } });

  // ------------------------------------------------------------------ in progress
  if (!complete) {
    return (
      <Screen
        width="form"
        footer={next ? <Button label={t("mock.start", { skill: skill(next.module) })} onPress={() => open(next.slug)} /> : undefined}
      >
        <TopBar onBack={back} />
        <View className="gap-5 pt-2">
          <PageTitle title={t("mock.title")} />
          <Card className="gap-2.5">
            <ProgressBar value={doneCount / 4} />
            <Text className="font-regular text-sm text-muted">{t("mock.progress", { done: doneCount })}</Text>
          </Card>
          <View className="gap-3">
            {MOCK_ORDER.map((s, i) => {
              const band = m.bands[s.module];
              const isNext = next?.module === s.module;
              return (
                <Card key={s.module} className="flex-row items-center gap-3">
                  <View className={cn("h-10 w-10 items-center justify-center rounded-full", band !== undefined || isNext ? "bg-brand-soft" : "bg-field")}>
                    {band !== undefined ? (
                      <Ionicons name="checkmark" size={20} color={colors.accentText} />
                    ) : (
                      <Text className="font-bold text-sm text-ink">{i + 1}</Text>
                    )}
                  </View>
                  <View className="flex-1">
                    <Text className="font-semibold text-base text-ink">{skill(s.module)}</Text>
                    <Text className="font-regular text-sm text-muted">
                      {t("mock.minutes", { count: s.minutes })} · {t(`mock.detail.${s.module as MockModule}`)}
                    </Text>
                  </View>
                  {band !== undefined ? <Text className="font-bold text-lg text-ink">{band.toFixed(1)}</Text> : isNext ? <Tag tone="brand" label={t("mock.next")} /> : null}
                </Card>
              );
            })}
          </View>
        </View>
      </Screen>
    );
  }

  // ------------------------------------------------------------------ summary
  const target = profile?.target_band ? Number(profile.target_band) : null;
  const report = mockReport(m.bands, attempts.data ?? [], target);
  const overall = m.overall_band ?? 0;
  const focus = report.focus;
  // Criterion names as the reports show them (the keys are fixed by the graders).
  const criterion = (s: SkillResult): string | null => {
    if (!s.weakest) return null;
    const key = s.weakest.key;
    return s.module === "writing"
      ? t(`writingReport.short.${key as "task_response" | "coherence_cohesion" | "lexical_resource" | "grammar_accuracy"}`)
      : t(`speakingReport.short.${key as "fluency_coherence" | "lexical_resource" | "grammar_accuracy" | "pronunciation"}`);
  };

  return (
    <Screen
      width="form"
      footer={
        <View className="gap-1">
          {focus?.attemptId ? (
            <Button label={t("mock.review", { skill: skill(focus.module) })} onPress={() => review(focus)} />
          ) : (
            <Button label={t("mock.home")} onPress={() => router.replace("/home")} />
          )}
          <LinkButton label={t("mock.plan")} tone="muted" onPress={() => router.push("/plan")} />
        </View>
      }
    >
      <TopBar onBack={back} />
      <View className="gap-5 pt-2">
        <PageTitle title={t("mock.summary")} subtitle={new Date(m.completed_at!).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })} />

        <Card className="items-center gap-1.5 py-6" >
          <Text className="font-semibold text-xs uppercase tracking-wider text-muted">{t("mock.overall")}</Text>
          <Text className="font-bold text-[56px] leading-[64px] text-ink" accessibilityLabel={`${t("mock.overall")} ${overall.toFixed(1)}`}>
            {overall.toFixed(1)}
          </Text>
          {target ? (
            <Text className={cn("font-semibold text-sm", overall >= target ? "text-success" : "text-brand-text")}>
              {t("mock.target", { band: target.toFixed(1) })} · {overall >= target ? t("mock.reached") : t("mock.toGo", { gap: (target - overall).toFixed(1) })}
            </Text>
          ) : null}
          <Text className="pt-1 text-center font-regular text-xs text-muted">{t("mock.estimate")}</Text>
        </Card>

        <View className="gap-2.5">
          <SectionLabel label={t("mock.bySkill")} />
          <View className="flex-row flex-wrap justify-between gap-y-3">
            {report.skills.map((s) => (
              <View key={s.module} className="w-[48.5%]">
                <Tile
                  onPress={() => review(s)}
                  label={`${skill(s.module)} ${s.band.toFixed(1)}. ${t("mock.openReview")}`}
                  className={cn("gap-1", focus?.module === s.module && "bg-brand-soft")}
                >
                  <View className="flex-row items-center justify-between">
                    <Text className="font-semibold text-[15px] text-ink">{skill(s.module)}</Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.muted} />
                  </View>
                  <Text className="font-bold text-[28px] text-ink">{s.band.toFixed(1)}</Text>
                  {s.gap !== null ? (
                    <Text className={cn("font-medium text-xs", s.gap >= 0 ? "text-success" : "text-danger")}>{s.gap === 0 ? t("mock.atTarget") : t("mock.vsTarget", { gap: signed(s.gap) })}</Text>
                  ) : null}
                </Tile>
              </View>
            ))}
          </View>
        </View>

        {focus ? (
          <Card className="gap-2">
            <Text className="font-semibold text-body text-ink" accessibilityRole="header">
              {t("mock.focusTitle", { skill: skill(focus.module) })}
            </Text>
            <Text className="font-regular text-sm text-ink">
              {focus.gap !== null && focus.gap < 0
                ? t("mock.focusGap", { skill: skill(focus.module), gap: Math.abs(focus.gap).toFixed(1) })
                : t("mock.focusLowest", { skill: skill(focus.module) })}
            </Text>
            {criterion(focus) ? (
              <Text className="font-semibold text-sm text-brand-text">
                {t("mock.weakest", { name: criterion(focus), score: focus.weakest!.score.toFixed(1) })}
              </Text>
            ) : null}
          </Card>
        ) : report.onTarget ? (
          <Card className="gap-2">
            <Text className="font-semibold text-body text-ink">{t("mock.onTargetTitle")}</Text>
            <Text className="font-regular text-sm text-ink">{t("mock.onTargetBody")}</Text>
          </Card>
        ) : null}
      </View>
    </Screen>
  );
}
