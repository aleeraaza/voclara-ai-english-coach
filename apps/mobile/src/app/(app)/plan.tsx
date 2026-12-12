// Study plan (Bento design, screen 26; PREMIUM_PLAN.md 5.6). Week by week from the day you
// started to your exam date: baseline, the skills furthest from your target first, then
// mocks. The blue tile compares today's honest estimate with the target; it never projects
// a future band. Free shows the current week; Pro opens the whole plan.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { SkeletonPage } from "@/components/Skeleton";
import { Button, Card, LinkButton, ListCard, ListRow, Notice, PageTitle, ProgressBar, Screen, TopBar } from "@/components/ui";
import { counted, formatEstimate, overallEstimate, skillBands } from "@/lib/bands";
import { useLessons } from "@/lib/lessons";
import { type Module, useRecentAttempts } from "@/lib/practice";
import { isoDateFromToday, useProfile } from "@/lib/profile";
import { useStudyPlan } from "@/lib/plan";
import { buildStudyPlan, type PlanWeek } from "@/lib/studyPlan";
import { useMocks } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

const localDate = (ts: string) => isoDateFromToday(0, new Date(ts));
const longDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "long" });

export default function StudyPlan() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { data: profile } = useProfile();
  const attempts = useRecentAttempts(200);
  const lessons = useLessons();
  const mocks = useMocks();
  const layout = useStudyPlan(profile ? profile.exam_date : undefined);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/home"));

  if (!profile || attempts.isPending || lessons.isPending || mocks.isPending || layout.isPending) {
    return (
      <Screen width="form" tone="paper">
        <TopBar onBack={back} />
        {attempts.isError || layout.isError ? <Notice text={t("plan.loadError")} /> : <SkeletonPage tiles={2} />}
      </Screen>
    );
  }

  const today = isoDateFromToday(0);
  const target = profile.target_band.toFixed(1);
  const exam = profile.exam_date;

  // No date, or a date that has passed: the plan has nothing to count back from.
  if (!exam || exam < today || !layout.data) {
    return (
      <Screen width="form" tone="paper" footer={<Button label={exam ? t("plan.newDate") : t("plan.setDate")} onPress={() => router.push("/edit-goal")} />}>
        <TopBar onBack={back} />
        <View className="gap-2 px-1 pt-4">
          <PageTitle title={exam ? t("plan.passedTitle") : t("plan.noDateTitle")} subtitle={exam ? t("plan.passedBody") : t("plan.noDateBody")} />
        </View>
      </Screen>
    );
  }

  const list = attempts.data ?? [];
  const skills = skillBands(list);
  const estimate = overallEstimate(skills);
  const plan = buildStudyPlan({
    layout: layout.data,
    target: profile.target_band,
    bandCheckDone: !!profile.diagnostic_completed_at,
    skills,
    estimate,
    lessons: lessons.data ?? [],
    attempts: counted(list).map((a) => ({ module: a.module, date: localDate(a.created_at) })),
    mocks: (mocks.data ?? []).filter((m) => m.completed_at).map((m) => localDate(m.completed_at!)),
  });
  const pro = profile.plan_status === "pro";
  const skillName = (m: Module) => t(`skills.${m}`);
  const current = plan.weeks.find((w) => w.state === "now") ?? plan.weeks[0];

  const weekTitle = (w: PlanWeek) => {
    if (w.kind === "baseline") return t("plan.baseline");
    if (w.kind === "final") return w.from === w.to ? t("plan.finalOne") : t("plan.final");
    if (w.skills.length === 1) return t(`plan.skill.${w.skills[0]}`);
    const names = w.skills.map(skillName);
    return t("plan.and", { a: names.slice(0, -1).join(", "), b: names.at(-1) });
  };
  const weekLabel = (w: PlanWeek) => {
    const name = w.from === w.to ? t("plan.week", { n: w.from }) : t("plan.weeks", { from: w.from, to: w.to });
    if (w.state === "next") return name;
    const state = w.state === "now" ? t("plan.state.now") : w.done < w.total ? t("plan.behind") : t("plan.state.past");
    return `${name} · ${state}`;
  };

  // The one next step: what this week asks for that isn't done yet.
  function nextStep(w: PlanWeek): { name: string; go: () => void } {
    if (w.kind === "final") return { name: t("plan.mock"), go: () => router.push("/mock") };
    if (w.kind === "baseline") {
      if (!profile!.diagnostic_completed_at) return { name: t("plan.bandCheck"), go: () => router.push("/band-check") };
      const m = plan.unmeasured[0] ?? plan.gap ?? "reading";
      return { name: skillName(m), go: () => router.push({ pathname: "/sets/[module]", params: { module: m } }) };
    }
    for (const m of w.skills) {
      const lesson = (lessons.data ?? []).find((l) => l.module === m && !l.completed_at && !l.locked);
      if (lesson) return { name: lesson.title, go: () => router.push({ pathname: "/learn/[slug]", params: { slug: lesson.slug } }) };
    }
    const m = w.skills[0];
    return { name: skillName(m), go: () => router.push({ pathname: "/sets/[module]", params: { module: m } }) };
  }
  const step = nextStep(current);

  return (
    <Screen width="form" tone="paper" footer={<Button label={t("plan.continue", { name: step.name })} onPress={step.go} />}>
      <TopBar onBack={back} />
      <View className="px-1 pb-4">
        <PageTitle title={t("plan.title", { target })} subtitle={t("plan.subtitle", { count: plan.totalWeeks, date: longDate(exam) })} />
      </View>

      {/* Where you stand today: an estimate, never a projection. */}
      <Card tone="brand" className="mb-3 gap-1">
        {estimate ? (
          <>
            <Text className="font-medium text-caption text-white/80">{t("plan.now")}</Text>
            <Text className="font-bold text-title text-white">{t("plan.nowRange", { band: formatEstimate(estimate), target })}</Text>
            <Text className="font-regular text-sm text-white/85">
              {plan.onTrack ? t("plan.inRange", { target }) : t("plan.gap", { skill: skillName(plan.gap!), target })}
            </Text>
          </>
        ) : (
          <>
            <Text className="font-medium text-caption text-white/80">{t("plan.unmeasuredTitle")}</Text>
            <Text className="font-regular text-body text-white">
              {plan.unmeasured.length === 4
                ? t("plan.unmeasuredAll")
                : t("plan.unmeasured", { skills: plan.unmeasured.map(skillName).join(", ") })}
            </Text>
          </>
        )}
        <Text className="pt-1 font-regular text-sm text-white/85">{t("plan.minutes", { count: profile.daily_minutes })}</Text>
      </Card>

      {/* The weeks, as a timeline. */}
      <Card tone="soft" className="gap-0">
        {plan.weeks.map((w, i) => {
          const locked = !pro && w.state === "next";
          const complete = w.done >= w.total;
          const last = i === plan.weeks.length - 1;
          return (
            <View key={w.from} className="flex-row gap-3">
              <View className="w-5 items-center">
                <View
                  className={cn(
                    "mt-1 h-5 w-5 items-center justify-center rounded-full",
                    w.state === "now" ? "bg-brand" : w.state === "past" && complete ? "bg-ink" : "bg-card",
                  )}
                >
                  {w.state === "past" && complete ? <Ionicons name="checkmark" size={12} color={colors.onInverse} /> : null}
                  {locked ? <Ionicons name="lock-closed" size={10} color={colors.muted} /> : null}
                </View>
                {last ? null : <View className="w-0.5 flex-1 bg-card" />}
              </View>
              <View className={cn("flex-1 gap-1", last ? "pb-1" : "pb-5")}>
                <Text className={cn("font-medium text-caption", w.state === "now" ? "text-brand-text" : "text-muted")}>{weekLabel(w)}</Text>
                <Text className={cn("font-semibold text-body", locked ? "text-muted" : "text-ink")}>{weekTitle(w)}</Text>
                {w.state === "now" ? (
                  <View className="flex-row items-center gap-2 pt-1">
                    <View className="flex-1">
                      <ProgressBar value={w.total ? w.done / w.total : 0} />
                    </View>
                    <Text className="font-regular text-xs text-muted">{t("plan.progress", { done: w.done, total: w.total })}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}
      </Card>

      <View className="mt-3">
        <ListCard>
          <ListRow
            icon="id-card-outline"
            tone="brand"
            title={t("testDay.profileRow")}
            subtitle={t("testDay.profileRowSub")}
            right={<Ionicons name="chevron-forward" size={18} color={colors.muted} />}
            onPress={() => router.push("/guide")}
            last
          />
        </ListCard>
      </View>

      {!pro && plan.weeks.some((w) => w.state === "next") ? (
        <View className="mt-3 gap-1 rounded-card bg-brand-soft p-4">
          <Text className="font-semibold text-body text-brand-text">{t("plan.lockedTitle")}</Text>
          <Text className="font-regular text-caption text-brand-text">{t("plan.lockedBody")}</Text>
          <View className="pt-1">
            <LinkButton label={t("plan.seePro")} onPress={() => router.push({ pathname: "/paywall", params: { from: "plan" } })} />
          </View>
        </View>
      ) : null}
    </Screen>
  );
}
