// Today (Home, PREMIUM_PLAN.md 1.5 and the Bento design, screen 05). A greeting with the
// exam countdown, one tile with today's session and a Start button, then tiles for the
// band estimate, the ink-dot streak, the four skills and the weakest spot. Today's steps
// sit underneath so each task is one tap away. From day 1 the steps come from the
// onboarding answers (last scores, how each skill feels); the free band check sits under
// the session tile until it's done, and takes the tile once it's started.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { InkDots } from "@/components/InkDots";
import { Grid } from "@/components/layout";
import { Mascot } from "@/components/Mascot";
import { SkeletonPage, SkeletonTile } from "@/components/Skeleton";
import { type IconName, ListCard, ListRow, Screen, SectionLabel, Tag, Tile, type Tone } from "@/components/ui";
import { formatEstimate, formatSkill, overallEstimate, skillBands } from "@/lib/bands";
import { belowMinimum } from "@/lib/goals";
import { useOpenFix } from "@/lib/lessons";
import { openTask } from "@/lib/session";
import { useRecentAttempts, useWeaknesses } from "@/lib/practice";
import { daysUntil, freezeJustUsed, streakState, useProfile } from "@/lib/profile";
import { redeemPendingReferral } from "@/lib/referral";
import { tagLabel } from "@/lib/tags";
import { taskReason } from "@/lib/taskReason";
import { type RoadmapTask, useBandCheck, useRoadmap } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAuthStore, useIsGuest } from "@/store/useAuthStore";
import { useAppTheme } from "@/theme/useAppTheme";

const KIND: Record<RoadmapTask["kind"], { label: "today.drill" | "today.practice" | "today.speedDrill"; icon: IconName; tone: Tone }> = {
  micro: { label: "today.drill", icon: "flash-outline", tone: "brand" },
  active: { label: "today.practice", icon: "create-outline", tone: "neutral" },
  vocab: { label: "today.speedDrill", icon: "text-outline", tone: "neutral" },
};
const MODULES = ["listening", "reading", "writing", "speaking"] as const;
const isModule = (m: string): m is (typeof MODULES)[number] => (MODULES as readonly string[]).includes(m);

/** Which days of the current Monday-to-Sunday week have at least one attempt. */
export function weekActivity(attempts: { created_at: string }[], today = new Date()): boolean[] {
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  const out = Array(7).fill(false) as boolean[];
  for (const a of attempts) {
    const d = new Date(a.created_at);
    const day = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - monday.getTime()) / 86_400_000);
    if (day >= 0 && day < 7) out[day] = true;
  }
  return out;
}


/** The black "Start" pill inside the session tile (the tile itself is the button). */
function StartPill({ label }: { label: string }) {
  return (
    <View className="mt-2 h-11 self-start justify-center rounded-full bg-charcoal px-6">
      <Text className="font-semibold text-[15px] text-white">{label}</Text>
    </View>
  );
}

export default function Home() {
  const { t } = useTranslation();
  /** "Reading", or the task kind when the module is unknown. */
  const moduleName = (m: string, kind: RoadmapTask["kind"]) => (isModule(m) ? t(`skills.${m}`) : t(KIND[kind].label));
  const { data: profile } = useProfile();
  const openFix = useOpenFix();
  const attempts = useRecentAttempts(60);
  const qc = useQueryClient();
  const bandCheckDone = !!profile?.diagnostic_completed_at;
  // The plan starts on day 1 from the onboarding answers; the band check sharpens it.
  const roadmap = useRoadmap();
  // Same rows the roadmap picks from; enough to say why each task is there.
  const weaknesses = useWeaknesses(10);
  const bandCheck = useBandCheck();
  const guest = useIsGuest();
  const userId = useAuthStore((s) => s.session?.user.id);
  const { colors } = useAppTheme();

  // A friend's code typed while saving progress is used once the account is saved.
  useEffect(() => {
    if (guest || !userId) return;
    void redeemPendingReferral().then((ok) => {
      if (ok) void qc.invalidateQueries({ queryKey: ["profile"] });
    });
  }, [guest, userId, qc]);

  if (!profile)
    return (
      <Screen bottomInset={false}>
        <SkeletonPage tiles={4} />
      </Screen>
    );

  // Guests have no name yet.
  const firstName = profile.full_name?.split(" ")[0];
  const examIn = daysUntil(profile.exam_date);
  const list = attempts.data ?? [];
  // Honest band maths (lib/bands.ts): drills never count, the overall estimate waits for
  // all 4 skills, and little data shows as a range.
  const skills = skillBands(list);
  const measured = MODULES.filter((m) => skills[m]);
  const estimate = overallEstimate(skills);
  const week = weekActivity(list);
  // A lost streak shows 0 and a gentle "it ended" card with sad Bun until they practise.
  const streak = streakState(profile);
  const atRisk = streak === "atRisk";
  const lost = streak === "lost";
  const streakDays = lost ? 0 : profile.streak_count;
  const savedByFreeze = freezeJustUsed(profile.last_freeze_used_on) && profile.streak_count > 1;
  const tasks = roadmap.data?.tasks ?? [];
  const next = tasks.find((x) => !x.done);
  const minutesLeft = tasks.filter((x) => !x.done).reduce((m, x) => m + x.minutes, 0);
  const checkDone = Object.keys(bandCheck.data ?? {}).length;
  const weak = weaknesses.data ?? [];
  const weakest = weak[0];
  // The skill with the lowest latest band is the "focus" skill, shown in blue.
  const focusModule = measured.length > 1 ? [...measured].sort((a, b) => skills[a]!.band - skills[b]!.band)[0] : null;
  const initial = (firstName ?? "?").charAt(0).toUpperCase();
  // Measured bands under the per-skill minimum (lib/goals.ts), lowest first.
  const underMinimum = belowMinimum(
    Object.fromEntries(MODULES.flatMap((m) => (skills[m] ? [[m, skills[m]!.band]] : []))),
    profile.skill_minimum,
  );
  const skillTileLabel = underMinimum.length && profile.skill_minimum != null
    ? `${t("today.skillBands")}. ${t("today.belowMin", { skill: t(`skills.${underMinimum[0]}`), band: profile.skill_minimum.toFixed(1) })}`
    : t("today.skillBands");

  // The session tile: a band check they've started, then today's next step, then a band
  // check not started yet, then "all done".
  const bandCheckTile = {
    caption: t("today.startHere"),
    title: checkDone > 0 ? t("today.bandCheckProgress", { done: checkDone }) : t("today.findBand"),
    chips: [t("today.allSkills"), t("common.free"), t("today.fifteenMin")],
    cta: checkDone > 0 ? t("common.continue") : t("common.start"),
    mood: "hello" as const,
    go: () => router.push("/band-check"),
  };
  const session = !bandCheckDone && checkDone > 0
    ? bandCheckTile
    : next
      ? {
          caption: t("today.session"),
          title: t("today.steps", { count: tasks.filter((x) => !x.done).length, minutes: minutesLeft }),
          chips: tasks.filter((x) => !x.done).map((x) => (x.kind === "micro" ? t("today.drill") : moduleName(x.module, x.kind))),
          cta: tasks.some((x) => x.done) ? t("common.continue") : t("common.start"),
          mood: "hello" as const,
          go: () => router.push("/session"),
        }
      : !bandCheckDone && roadmap.data
        ? bandCheckTile
        : roadmap.data?.is_completed
        ? {
            caption: t("today.session"),
            title: t("today.allDone"),
            chips: [t("today.seeYouTomorrow")],
            cta: t("today.practiseMore"),
            mood: "celebrate" as const,
            go: () => router.push("/practice"),
          }
        : null;

  return (
    <Screen bottomInset={false}>
      {/* Greeting, exam countdown, and the profile behind the avatar. */}
      <View className="flex-row items-center gap-3 px-1 pb-3 pt-2">
        <View className="flex-1">
          <Text className="font-bold text-title text-ink" numberOfLines={1}>
            {firstName ? t("today.hi", { name: firstName }) : t("today.hiThere")}
          </Text>
          <Pressable onPress={() => router.push("/plan")} accessibilityRole="button" accessibilityHint={t("plan.open")} className="flex-row items-center gap-1 self-start">
            <Text className="font-regular text-body text-muted">
              {examIn === null ? t("today.noExamDate") : examIn === 0 ? t("today.examDay") : t("today.examIn", { count: examIn })}
            </Text>
            <Ionicons name="chevron-forward" size={14} color={colors.muted} />
          </Pressable>
        </View>
        <Pressable
          onPress={() => router.push("/profile")}
          accessibilityRole="button"
          accessibilityLabel={t("tabs.profileAndSettings")}
          className="h-11 w-11 items-center justify-center rounded-full bg-card active:opacity-80"
        >
          <Text className="font-semibold text-base text-ink">{initial}</Text>
        </Pressable>
      </View>

      <View className="gap-3">
        {lost ? (
          <View
            className="flex-row items-center gap-3 rounded-card bg-card p-4"
            accessible
            accessibilityLabel={`${t("today.streakLost", { count: profile.streak_count })}. ${t("today.streakLostSub")}`}
          >
            <Mascot mood="sad" size={56} />
            <View className="flex-1 gap-1">
              <Text className="font-bold text-base text-ink">{t("today.streakLost", { count: profile.streak_count })}</Text>
              <Text className="font-regular text-caption text-muted">{t("today.streakLostSub")}</Text>
              {profile.longest_streak > 1 ? (
                <Text className="font-semibold text-xs text-ink">{t("today.streakBest", { count: profile.longest_streak })}</Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {session ? (
          <Tile onPress={session.go} label={`${session.caption}: ${session.title}. ${session.cta}`} className="flex-row items-center gap-2">
            <View className="flex-1 gap-1.5">
              <Text className="font-regular text-caption text-muted">{session.caption}</Text>
              <Text className="font-bold text-[22px] leading-7 text-ink">{session.title}</Text>
              <View className="flex-row flex-wrap gap-1.5">
                {session.chips.map((c, i) => (
                  <Tag key={`${c}-${i}`} label={c} tone={i === 0 ? "brand" : "neutral"} />
                ))}
              </View>
              <StartPill label={session.cta} />
            </View>
            <Mascot mood={atRisk && session.mood === "hello" ? "worried" : session.mood} size={76} />
          </Tile>
        ) : (
          roadmap.isError ? (
            <View className="rounded-card bg-card p-4">
              <Text className="font-regular text-body text-muted">{t("today.planError")}</Text>
            </View>
          ) : (
            <SkeletonTile className="h-[150px]" lines={3} />
          )
        )}

        {!bandCheckDone && session !== bandCheckTile ? (
          <ListCard>
            <ListRow
              icon="stats-chart-outline"
              tone="brand"
              title={t("today.findBand")}
              subtitle={t("today.bandCheckSub")}
              right={<IconChipArrow />}
              onPress={bandCheckTile.go}
              last
            />
          </ListCard>
        ) : null}

        <Grid>
          <Tile
            onPress={() => router.push("/progress")}
            label={t("today.bandEstimateLabel", {
              band: estimate ? formatEstimate(estimate) : t("today.skillsMeasured", { count: measured.length }),
              target: profile.target_band.toFixed(1),
            })}
            className="h-[146px] justify-between"
          >
            <Text className="font-regular text-caption text-muted">{t("today.bandEstimate")}</Text>
            {estimate ? (
              <Text className={cn("font-bold text-ink", estimate.sure ? "text-display" : "text-title")} numberOfLines={1}>
                {formatEstimate(estimate)}
              </Text>
            ) : (
              <Text className="font-bold text-title text-ink">{t("today.skillsOf4", { count: measured.length })}</Text>
            )}
            <Text className="font-semibold text-xs text-ink" numberOfLines={1}>
              {estimate ? t("common.target", { band: profile.target_band.toFixed(1) }) : t("today.measureAll")}
            </Text>
          </Tile>
          <View
            className="h-[146px] justify-between rounded-card bg-card p-4"
            accessible
            accessibilityLabel={`${t("today.streakLabel", { count: streakDays })}${atRisk ? `. ${t("today.keepStreak")}` : lost ? `. ${t("today.newStreak")}` : ""}`}
          >
            <Text className="font-regular text-caption text-muted">
              {atRisk ? t("today.keepStreak") : lost ? t("today.newStreak") : t("today.streak")}
            </Text>
            <Text className="font-bold text-display text-ink">
              {streakDays}
              <Text className="font-medium text-lg text-ink"> {t("today.days", { count: streakDays })}</Text>
            </Text>
            <InkDots days={week} width={136} />
          </View>
        </Grid>

        <Tile onPress={() => router.push("/progress")} label={skillTileLabel} className="flex-row gap-2 py-3.5">
          {MODULES.map((m) => {
            const b = skills[m];
            const focus = m === focusModule;
            const last = profile.prev_scores?.[m];
            const under = underMinimum.includes(m);
            return (
              <View key={m} className="flex-1 gap-0.5">
                <Text className="font-regular text-xs text-muted">{t(`skills.${m}`)}</Text>
                <Text
                  className={cn("font-bold", b && b.samples < 3 ? "text-[15px] leading-[30px]" : "text-[22px]", focus ? "text-brand-text" : "text-ink")}
                  numberOfLines={1}
                >
                  {b ? formatSkill(b) : "–"}
                </Text>
                {/* The minimum they need, when a measured band is under it; else the last
                    official score (self-reported, never counted as a band). */}
                {under && profile.skill_minimum != null ? (
                  <Text className="font-semibold text-xs text-brand-text" numberOfLines={1}>
                    {t("today.needsMin", { band: profile.skill_minimum.toFixed(1) })}
                  </Text>
                ) : !b && last != null ? (
                  <Text className="font-regular text-xs text-muted" numberOfLines={1}>
                    {t("today.lastScore", { band: last.toFixed(1) })}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </Tile>

        {weakest ? (
          <Tile
            tone="brand"
            onPress={() => openFix(weakest.skill_tag)}
            label={t("today.weakSpotLabel", { skill: tagLabel(weakest.skill_tag) })}
            className="flex-row items-center gap-3"
          >
            <View className="flex-1 gap-0.5">
              <Text className="font-regular text-xs text-white/85">{t("today.weakSpot", { percent: Math.round(weakest.accuracy_percent) })}</Text>
              <Text className="font-semibold text-[17px] text-white">{tagLabel(weakest.skill_tag)}</Text>
            </View>
            <View className="rounded-full bg-white/20 px-3 py-1.5">
              <Text className="font-semibold text-xs text-white">{t("today.fixIt")}</Text>
            </View>
          </Tile>
        ) : null}

        {savedByFreeze || guest ? (
          <ListCard>
            {savedByFreeze ? (
              <ListRow
                icon="snow-outline"
                tone="brand"
                title={t("today.freezeSaved", { count: profile.streak_count })}
                subtitle={t("today.freezeHow")}
                last={!guest}
              />
            ) : null}
            {guest ? (
              <ListRow
                icon="cloud-upload-outline"
                title={t("today.saveProgress")}
                subtitle={t("today.notSaved")}
                right={<Ionicons name="chevron-forward" size={18} color={colors.muted} />}
                onPress={() => router.push("/save-progress")}
                last
              />
            ) : null}
          </ListCard>
        ) : null}

        {tasks.length ? (
          <>
            <SectionLabel
              label={t("today.stepsTitle")}
              right={roadmap.data ? <Text className="font-regular text-caption text-muted">{t("today.stepsDone", { done: roadmap.data.completed_count })}</Text> : null}
            />
            <ListCard>
              {tasks.map((task, i) => {
                const kind = KIND[task.kind];
                const what = task.kind === "micro" && task.skill_tag ? tagLabel(task.skill_tag) : task.title;
                return (
                  <ListRow
                    key={`${task.kind}-${task.test_id}`}
                    icon={task.done ? "checkmark" : task.kind === "active" && task.module === "speaking" ? "mic-outline" : kind.icon}
                    tone={task.done ? "success" : task === next ? "brand" : kind.tone}
                    title={`${moduleName(task.module, task.kind)} · ${what}`}
                    subtitle={task.done ? t("today.stepDone") : `${t("common.minutes", { count: task.minutes })} · ${taskReason(task, weak).split(". ")[0].replace(/\.$/, "")}`}
                    right={task.done ? null : <IconChipArrow />}
                    onPress={() => openTask(task)}
                    last={i === tasks.length - 1}
                  />
                );
              })}
            </ListCard>
            {profile.daily_minutes === 60 && roadmap.data?.is_completed ? (
              <ListCard>
                <ListRow icon="add-circle-outline" title={t("today.extra")} subtitle={t("today.extraSub")} right={<IconChipArrow />} onPress={() => router.push("/practice")} last />
              </ListCard>
            ) : null}
          </>
        ) : null}
      </View>
    </Screen>
  );
}

function IconChipArrow() {
  const { colors } = useAppTheme();
  return <Ionicons name="chevron-forward" size={18} color={colors.muted} />;
}

