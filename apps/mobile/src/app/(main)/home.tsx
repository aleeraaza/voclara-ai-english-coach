// Screen 3: Home Dashboard (PRD Flow 3). A greeting with the streak, one band card (estimate
// against the target and this week's goal), then today's 3 personalised tasks from the daily
// roadmap as one flat list. Before the band check is done, it sits at the top of the list.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { type ReactNode, useEffect } from "react";
import { Pressable, Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { type IconName, IconChip, ListCard, ListRow, Screen, type Tone } from "@/components/ui";
import { officialBand } from "@/lib/placement";
import { type AttemptSummary, useRecentAttempts, useWeaknesses } from "@/lib/practice";
import { daysUntil, freezeJustUsed, isoDateFromToday, useProfile, useWeekActivity } from "@/lib/profile";
import { redeemPendingReferral } from "@/lib/referral";
import { claimSavePrompt } from "@/lib/savePrompt";
import { tagLabel } from "@/lib/tags";
import { taskReason } from "@/lib/taskReason";
import { type RoadmapTask, useBandCheck, useRoadmap } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAuthStore, useIsGuest } from "@/store/useAuthStore";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

const KIND: Record<RoadmapTask["kind"], { label: string; icon: IconName; tone: Tone }> = {
  micro: { label: "Drill", icon: "flash-outline", tone: "lime" },
  active: { label: "Practice", icon: "create-outline", tone: "purple" },
  vocab: { label: "Speed drill", icon: "text-outline", tone: "orange" },
};
const MODULE: Record<string, string> = { listening: "Listening", reading: "Reading", writing: "Writing", speaking: "Speaking" };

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

/** Latest band per module. */
function latestBands(attempts: AttemptSummary[]): number[] {
  const seen = new Map<string, number>();
  for (const a of attempts) if (!seen.has(a.module)) seen.set(a.module, a.overall_band);
  return [...seen.values()];
}

function openTask(t: RoadmapTask) {
  router.push({
    pathname: "/test/[id]",
    params: {
      id: t.test_id,
      context: t.kind === "active" ? "practice" : "drill",
      // The daily speaking task is one cue card (about 10 minutes).
      ...(t.module === "speaking" ? { parts: "2" } : {}),
    },
  });
}

function StartChip({ label = "Start" }: { label?: string }) {
  return (
    <View className="rounded-full bg-lime px-3 py-1.5">
      <Text className="font-semibold text-xs text-charcoal">{label}</Text>
    </View>
  );
}

function SectionHead({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View className="mb-2.5 mt-6 flex-row items-center justify-between">
      <Text className="font-semibold text-[17px] text-ink">{title}</Text>
      {right}
    </View>
  );
}

export default function Home() {
  const { data: profile } = useProfile();
  const attempts = useRecentAttempts(60);
  const weekGoal = useWeekActivity();
  const qc = useQueryClient();
  const bandCheckDone = !!profile?.diagnostic_completed_at;
  // The quick level check already seeds the weakness tracker, so the daily plan can start
  // right after it; the full band check sharpens it later.
  const hasPlan = bandCheckDone || profile?.placement_band != null;
  const roadmap = useRoadmap(hasPlan);
  // Same rows the roadmap picks from; enough to say why each task is there.
  const weaknesses = useWeaknesses(10);
  const bandCheck = useBandCheck();
  const guest = useIsGuest();
  const userId = useAuthStore((s) => s.session?.user.id);
  const { colors, scheme } = useAppTheme();

  // Right after onboarding, a guest is asked once (ever, not every launch) to save their
  // progress. They can say Later; the Home row keeps the option open.
  const profileLoaded = !!profile;
  useEffect(() => {
    if (!guest || !profileLoaded || !userId) return;
    void claimSavePrompt(userId).then((first) => {
      if (first) router.push("/save-progress");
    });
  }, [guest, profileLoaded, userId]);

  // A friend's code typed while saving progress is used once the account is saved.
  useEffect(() => {
    if (guest || !userId) return;
    void redeemPendingReferral().then((ok) => {
      if (ok) void qc.invalidateQueries({ queryKey: ["profile"] });
    });
  }, [guest, userId, qc]);

  if (!profile) return null;

  // Guests have no name yet.
  const firstName = profile.full_name?.split(" ")[0];
  const examIn = daysUntil(profile.exam_date);
  const list = attempts.data ?? [];
  const latest = latestBands(list);
  const estimate = latest.length ? officialBand(latest) : profile.placement_band;
  const week = weekActivity(list);
  const practisedToday = profile.last_streak_date === isoDateFromToday(0);
  const atRisk = profile.streak_count > 0 && !practisedToday;
  const savedByFreeze = freezeJustUsed(profile.last_freeze_used_on) && profile.streak_count > 1;
  const goal = weekGoal.data?.goal ?? profile.weekly_goal_days;
  const daysThisWeek = Math.min(7, weekGoal.data?.days ?? week.filter(Boolean).length);
  const tasks = roadmap.data?.tasks ?? [];
  const activeIdx = tasks.findIndex((t) => !t.done);
  const checkDone = Object.keys(bandCheck.data ?? {}).length;
  const weak = weaknesses.data ?? [];

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <Screen bottomInset={false}>
      {/* Greeting, exam countdown and the streak. */}
      <View className="h-16 flex-row items-center gap-3">
        <Pressable
          onPress={() => router.push("/profile")}
          accessibilityRole="button"
          accessibilityLabel="Profile"
          className="h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-lime/25"
        >
          <Mascot mood={atRisk ? "worried" : "wave"} size={30} still />
        </Pressable>
        <View className="flex-1">
          <Text className="font-semibold text-base text-ink" numberOfLines={1}>
            {firstName ? `${greeting}, ${firstName}` : greeting}
          </Text>
          <Text className="font-regular text-[13px] text-muted">
            {examIn === null ? "Set your exam date in Profile" : examIn === 0 ? "Exam day. You've got this!" : `Test in ${examIn} days`}
          </Text>
        </View>
        <View
          className="flex-row items-center gap-1 rounded-full border border-line px-3 py-1.5"
          accessible
          accessibilityLabel={`${profile.streak_count} day streak${atRisk ? ". Practise today to keep it" : ""}`}
        >
          <Ionicons name="flame" size={16} color={profile.streak_count ? brand.orange : colors.muted} />
          <Text className="font-semibold text-sm text-ink">{profile.streak_count}</Text>
        </View>
      </View>

      {/* The one dark card: where they are, where they aim, and this week. */}
      <Pressable
        onPress={() => router.push("/progress")}
        accessibilityRole="button"
        accessibilityLabel={`Band estimate ${estimate != null ? estimate.toFixed(1) : "not measured yet"}, target ${profile.target_band.toFixed(1)}. This week ${daysThisWeek} of ${goal} days.`}
        className="mt-3 gap-3 rounded-card bg-inverse p-4 active:opacity-90"
      >
        <View className="flex-row items-end gap-2">
          <View className="flex-1">
            <Text className="font-regular text-xs text-on-inverse/70">Band estimate</Text>
            <Text className="font-bold text-3xl text-on-inverse">
              {estimate != null ? estimate.toFixed(1) : "–"}
              <Text className="font-medium text-base text-on-inverse/60"> / {profile.target_band.toFixed(1)}</Text>
            </Text>
          </View>
          <View className="items-end gap-1">
            <View className="flex-row gap-1" accessibilityLabel={`${profile.streak_freezes} of 2 streak freezes`}>
              {[0, 1].map((i) => (
                <Ionicons key={i} name="snow" size={14} color={colors.onInverse} style={{ opacity: i < profile.streak_freezes ? 1 : 0.25 }} />
              ))}
            </View>
            <Text className="font-regular text-xs text-on-inverse/70">
              This week {daysThisWeek} / {goal} days
            </Text>
          </View>
        </View>
        <View className="h-1.5 overflow-hidden rounded-full bg-on-inverse/20">
          {/* Lime on the dark card; in dark mode the card itself is lime, so the fill is dark. */}
          <View
            className="h-full rounded-full"
            style={{
              width: `${Math.round(Math.min(1, daysThisWeek / goal) * 100)}%`,
              backgroundColor: scheme === "dark" ? colors.onInverse : brand.lime,
            }}
          />
        </View>
      </Pressable>

      {savedByFreeze || guest ? (
        <View className="mt-3">
          <ListCard>
            {savedByFreeze ? (
              <ListRow
                icon="snow-outline"
                tone="purple"
                title={`A freeze saved your ${profile.streak_count}-day streak`}
                subtitle="You earn one every 7 days of streak"
                last={!guest}
              />
            ) : null}
            {guest ? (
              <ListRow
                icon="cloud-upload-outline"
                tone="orange"
                title="Save your progress"
                subtitle="Your band and plan aren't saved to an account yet"
                right={<Ionicons name="chevron-forward" size={18} color={colors.muted} />}
                onPress={() => router.push("/save-progress")}
                last
              />
            ) : null}
          </ListCard>
        </View>
      ) : null}

      <SectionHead
        title="Today's plan"
        right={roadmap.data ? <Text className="font-regular text-sm text-muted">{roadmap.data.completed_count} of 3 done</Text> : null}
      />
      <ListCard>
        {!bandCheckDone ? (
          <ListRow
            icon="speedometer-outline"
            tone="lime"
            title={checkDone > 0 ? `Band check · ${checkDone} of 4 done` : profile.placement_band != null ? "Confirm your band" : "Find your starting band"}
            subtitle="Free · about 15 minutes · all 4 skills"
            right={<StartChip label={checkDone > 0 ? "Continue" : "Start"} />}
            onPress={() => router.push("/band-check")}
            last={!hasPlan || (!tasks.length && !roadmap.isPending && !roadmap.isError)}
          />
        ) : null}
        {hasPlan && roadmap.isPending ? <ListRow title="Building your plan..." last /> : null}
        {hasPlan && roadmap.isError ? <ListRow icon="cloud-offline-outline" title="Couldn't load today's plan" subtitle="Pull down to retry" last /> : null}
        {tasks.map((t, i) => {
          const kind = KIND[t.kind];
          const active = i === activeIdx && bandCheckDone;
          const what = t.kind === "micro" && t.skill_tag ? tagLabel(t.skill_tag) : t.title;
          return (
            <ListRow
              key={`${t.kind}-${t.test_id}`}
              icon={t.done ? "checkmark" : t.kind === "active" && t.module === "speaking" ? "mic-outline" : kind.icon}
              tone={t.done ? "success" : kind.tone}
              title={`${MODULE[t.module] ?? kind.label} · ${what}`}
              subtitle={t.done ? "Done" : `${t.minutes} min · ${taskReason(t, weak).split(". ")[0].replace(/\.$/, "")}`}
              right={
                t.done ? (
                  <Text className="font-regular text-xs text-muted">Review</Text>
                ) : active ? (
                  <StartChip />
                ) : (
                  <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                )
              }
              onPress={() => openTask(t)}
              last={i === tasks.length - 1}
            />
          );
        })}
      </ListCard>
      {roadmap.data?.is_completed ? (
        <View className={cn("mt-3 flex-row items-center gap-3 rounded-card bg-lime/20 p-3.5")}>
          <IconChip icon="trophy-outline" tone="lime" size={36} />
          <Text className="flex-1 font-semibold text-[15px] text-ink">All done for today. See you tomorrow!</Text>
        </View>
      ) : null}
    </Screen>
  );
}
