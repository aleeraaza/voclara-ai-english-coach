// A mock exam in progress, and its summary once all four skills are in (PRD Flow 5,
// PREMIUM_PLAN.md 5.7). The overall band and each skill's band come from the server (PRD 10.3
// rounding); lib/mockReport.ts compares them with the target and picks the next focus.
// No mascot on this screen: it shows band scores.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { SkeletonPage } from "@/components/Skeleton";
import { Button, Card, LinkButton, PageTitle, ProgressBar, Screen, SectionLabel, Tag, Tile, TopBar } from "@/components/ui";
import { MOCK_SLUGS, type MockModule, mockReport, type MockStep, mockSteps, type SkillResult, stepAttempt } from "@/lib/mockReport";
import { useProfile } from "@/lib/profile";
import { useMock, useMockAttempts, useTestsBySlug } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

const signed = (n: number) => `${n > 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}`;

export default function MockSessionScreen() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const mock = useMock(id);
  const attempts = useMockAttempts(id);
  const tests = useTestsBySlug(MOCK_SLUGS);
  const { data: profile } = useProfile();
  const m = mock.data;
  const skill = (module: string) => t(`learn.modules.${module as MockModule}`);
  const back = () => router.replace("/mock");

  if (mock.isPending || tests.isPending || attempts.isPending) return <SkeletonPage />;
  if (!m) {
    return (
      <Screen width="form">
        <TopBar onBack={back} />
        <Text className="pt-20 text-center font-regular text-base text-muted">{t("mock.notFound")}</Text>
      </Screen>
    );
  }

  const complete = !!m.completed_at;
  const steps = mockSteps(profile?.test_type, m.format);
  // A step is done once this mock has an attempt for its test.
  const testIds = Object.fromEntries(Object.entries(tests.data ?? {}).map(([slug, test]) => [slug, test.id]));
  const attemptOf = (s: MockStep) => stepAttempt(s, testIds, attempts.data ?? []);
  const next = steps.find((s) => !attemptOf(s));
  const doneCount = steps.filter((s) => attemptOf(s)).length;
  // Listening parts and Reading passages show their score (the band comes from all of them together).
  const resultOf = (s: MockStep): string | null => {
    const a = attemptOf(s);
    if (!a) return null;
    if (s.key !== s.module && (s.module === "reading" || s.module === "listening")) return `${a.criteria?.correct ?? 0}/${a.criteria?.total ?? 0}`;
    return a.band == null ? null : a.band.toFixed(1);
  };
  const detail = (s: MockStep) =>
    s.key === "writing_task1" && profile?.test_type === "general" ? t("mock.detail.writing_task1_general") : t(`mock.detail.${s.key}`);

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
        footer={next ? <Button label={t("mock.start", { skill: t(`mock.step.${next.key}`) })} onPress={() => open(next.slug)} /> : undefined}
      >
        <TopBar onBack={back} />
        <View className="gap-5 pt-2">
          <PageTitle title={t("mock.title")} />
          <Card className="gap-2.5">
            <ProgressBar value={doneCount / steps.length} />
            <Text className="font-regular text-sm text-muted">{t("mock.progress", { done: doneCount, total: steps.length })}</Text>
          </Card>
          <View className="gap-3">
            {steps.map((s, i) => {
              const done = !!attemptOf(s);
              const result = resultOf(s);
              const isNext = next?.key === s.key;
              return (
                <Card key={s.key} className="flex-row items-center gap-3">
                  <View className={cn("h-10 w-10 items-center justify-center rounded-full", done || isNext ? "bg-brand-soft" : "bg-field")}>
                    {done ? (
                      <Ionicons name="checkmark" size={20} color={colors.accentText} />
                    ) : (
                      <Text className="font-bold text-sm text-ink">{i + 1}</Text>
                    )}
                  </View>
                  <View className="flex-1">
                    <Text className="font-semibold text-base text-ink">{t(`mock.step.${s.key}`)}</Text>
                    <Text className="font-regular text-sm text-muted">
                      {t("mock.minutes", { count: s.minutes })} · {detail(s)}
                    </Text>
                  </View>
                  {result ? <Text className="font-bold text-lg text-ink">{result}</Text> : isNext ? <Tag tone="brand" label={t("mock.next")} /> : null}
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
