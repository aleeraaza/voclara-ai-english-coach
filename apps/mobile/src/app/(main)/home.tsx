// Today (Home, PREMIUM_PLAN.md 1.5 and the Bento design, screen 05). A greeting with the
// exam countdown, one tile with today's session and a Start button, then tiles for the
// band estimate, the ink-dot streak, the four skills and the weakest spot. Today's steps
// sit underneath so each task is one tap away. Before the band check is done, the session
// tile offers it instead.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";

import { InkDots } from "@/components/InkDots";
import { Grid } from "@/components/layout";
import { Mascot } from "@/components/Mascot";
import { type IconName, ListCard, ListRow, Screen, SectionLabel, Tag, Tile, type Tone } from "@/components/ui";
import { officialBand } from "@/lib/placement";
import { type AttemptSummary, useRecentAttempts, useWeaknesses } from "@/lib/practice";
import { daysUntil, freezeJustUsed, isoDateFromToday, useProfile } from "@/lib/profile";
import { redeemPendingReferral } from "@/lib/referral";
import { claimSavePrompt } from "@/lib/savePrompt";
import { tagLabel } from "@/lib/tags";
import { taskReason } from "@/lib/taskReason";
import { type RoadmapTask, useBandCheck, useRoadmap } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAuthStore, useIsGuest } from "@/store/useAuthStore";
import { useAppTheme } from "@/theme/useAppTheme";

const KIND: Record<RoadmapTask["kind"], { label: string; icon: IconName; tone: Tone }> = {
  micro: { label: "Drill", icon: "flash-outline", tone: "brand" },
  active: { label: "Practice", icon: "create-outline", tone: "neutral" },
  vocab: { label: "Speed drill", icon: "text-outline", tone: "neutral" },
};
const MODULES = ["listening", "reading", "writing", "speaking"] as const;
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

/** Latest band per module (attempts arrive newest first). */
function latestByModule(attempts: AttemptSummary[]): Map<string, number> {
  const seen = new Map<string, number>();
  for (const a of attempts) if (!seen.has(a.module)) seen.set(a.module, a.overall_band);
  return seen;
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

/** The black "Start" pill inside the session tile (the tile itself is the button). */
function StartPill({ label }: { label: string }) {
  return (
    <View className="mt-2 h-11 self-start justify-center rounded-full bg-charcoal px-6">
      <Text className="font-semibold text-[15px] text-white">{label}</Text>
    </View>
  );
}

export default function Home() {
  const { data: profile } = useProfile();
  const attempts = useRecentAttempts(60);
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
  const { colors } = useAppTheme();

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
  const bands = latestByModule(list);
  const estimate = bands.size ? officialBand([...bands.values()]) : profile.placement_band;
  const week = weekActivity(list);
  const practisedToday = profile.last_streak_date === isoDateFromToday(0);
  const atRisk = profile.streak_count > 0 && !practisedToday;
  const savedByFreeze = freezeJustUsed(profile.last_freeze_used_on) && profile.streak_count > 1;
  const tasks = roadmap.data?.tasks ?? [];
  const next = tasks.find((t) => !t.done);
  const minutesLeft = tasks.filter((t) => !t.done).reduce((m, t) => m + t.minutes, 0);
  const checkDone = Object.keys(bandCheck.data ?? {}).length;
  const weak = weaknesses.data ?? [];
  const weakest = weak[0];
  // The skill with the lowest latest band is the "focus" skill, shown in blue.
  const focusModule = [...bands.entries()].sort((a, b) => a[1] - b[1])[0]?.[0];
  const initial = (firstName ?? "?").charAt(0).toUpperCase();

  // The session tile: the band check first, then today's next step, then "all done".
  const session = !bandCheckDone
    ? {
        caption: "Start here",
        title: checkDone > 0 ? `Band check · ${checkDone} of 4 done` : profile.placement_band != null ? "Confirm your band" : "Find your starting band",
        chips: ["All 4 skills", "Free", "15 min"],
        cta: checkDone > 0 ? "Continue" : "Start",
        mood: "hello" as const,
        go: () => router.push("/band-check"),
      }
    : next
      ? {
          caption: "Today's session",
          title: `${tasks.filter((t) => !t.done).length} ${tasks.filter((t) => !t.done).length === 1 ? "step" : "steps"} · ${minutesLeft} min`,
          chips: tasks.filter((t) => !t.done).map((t) => (t.kind === "micro" ? "Drill" : (MODULE[t.module] ?? KIND[t.kind].label))),
          cta: tasks.some((t) => t.done) ? "Continue" : "Start",
          mood: "hello" as const,
          go: () => openTask(next),
        }
      : roadmap.data?.is_completed
        ? {
            caption: "Today's session",
            title: "All done for today",
            chips: ["See you tomorrow"],
            cta: "Practise more",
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
            {firstName ? `Hi, ${firstName}` : "Hi there"}
          </Text>
          <Text className="font-regular text-body text-muted">
            {examIn === null ? "Set your exam date in Profile" : examIn === 0 ? "Exam day. You've got this!" : `Exam in ${examIn} days`}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push("/profile")}
          accessibilityRole="button"
          accessibilityLabel="Profile and settings"
          className="h-11 w-11 items-center justify-center rounded-full bg-card active:opacity-80"
        >
          <Text className="font-semibold text-base text-ink">{initial}</Text>
        </Pressable>
      </View>

      <View className="gap-3">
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
            <Mascot mood={atRisk && session.mood === "hello" ? "sleepy" : session.mood} size={76} />
          </Tile>
        ) : (
          <View className="rounded-card bg-card p-4">
            <Text className="font-regular text-body text-muted">{roadmap.isError ? "Couldn't load today's plan. Pull down to retry." : "Building your plan..."}</Text>
          </View>
        )}

        <Grid>
          <Tile onPress={() => router.push("/progress")} label={`Band estimate ${estimate != null ? estimate.toFixed(1) : "not measured yet"}, target ${profile.target_band.toFixed(1)}`} className="h-[146px] justify-between">
            <Text className="font-regular text-caption text-muted">Band estimate</Text>
            <Text className="font-bold text-display text-ink">{estimate != null ? estimate.toFixed(1) : "–"}</Text>
            <Text className="font-semibold text-xs text-ink">Target {profile.target_band.toFixed(1)}</Text>
          </Tile>
          <View
            className="h-[146px] justify-between rounded-card bg-card p-4"
            accessible
            accessibilityLabel={`${profile.streak_count} day streak${atRisk ? ". Practise today to keep it" : ""}`}
          >
            <Text className="font-regular text-caption text-muted">{atRisk ? "Practise today to keep it" : "Streak"}</Text>
            <Text className="font-bold text-display text-ink">
              {profile.streak_count}
              <Text className="font-medium text-lg text-ink"> {profile.streak_count === 1 ? "day" : "days"}</Text>
            </Text>
            <InkDots days={week} width={136} />
          </View>
        </Grid>

        <Tile onPress={() => router.push("/progress")} label="Your band in each skill" className="flex-row gap-2 py-3.5">
          {MODULES.map((m) => {
            const b = bands.get(m);
            const focus = m === focusModule && bands.size > 1;
            return (
              <View key={m} className="flex-1 gap-0.5">
                <Text className="font-regular text-xs text-muted">{MODULE[m]}</Text>
                <Text className={cn("font-bold text-[22px]", focus ? "text-brand-text" : "text-ink")}>{b != null ? b.toFixed(1) : "–"}</Text>
              </View>
            );
          })}
        </Tile>

        {weakest ? (
          <Tile
            tone="brand"
            onPress={() => router.push({ pathname: "/drills", params: { tag: weakest.skill_tag } })}
            label={`Your weak spot: ${tagLabel(weakest.skill_tag)}. Fix it.`}
            className="flex-row items-center gap-3"
          >
            <View className="flex-1 gap-0.5">
              <Text className="font-regular text-xs text-white/85">Your weak spot · {Math.round(weakest.accuracy_percent)}% right</Text>
              <Text className="font-semibold text-[17px] text-white">{tagLabel(weakest.skill_tag)}</Text>
            </View>
            <View className="rounded-full bg-white/20 px-3 py-1.5">
              <Text className="font-semibold text-xs text-white">Fix it</Text>
            </View>
          </Tile>
        ) : null}

        {savedByFreeze || guest ? (
          <ListCard>
            {savedByFreeze ? (
              <ListRow
                icon="snow-outline"
                tone="brand"
                title={`A freeze saved your ${profile.streak_count}-day streak`}
                subtitle="You earn one every 7 days of streak"
                last={!guest}
              />
            ) : null}
            {guest ? (
              <ListRow
                icon="cloud-upload-outline"
                title="Save your progress"
                subtitle="Your band and plan aren't saved to an account yet"
                right={<Ionicons name="chevron-forward" size={18} color={colors.muted} />}
                onPress={() => router.push("/save-progress")}
                last
              />
            ) : null}
          </ListCard>
        ) : null}

        {bandCheckDone && tasks.length ? (
          <>
            <SectionLabel
              label="Today's steps"
              right={roadmap.data ? <Text className="font-regular text-caption text-muted">{roadmap.data.completed_count} of 3 done</Text> : null}
            />
            <ListCard>
              {tasks.map((t, i) => {
                const kind = KIND[t.kind];
                const what = t.kind === "micro" && t.skill_tag ? tagLabel(t.skill_tag) : t.title;
                return (
                  <ListRow
                    key={`${t.kind}-${t.test_id}`}
                    icon={t.done ? "checkmark" : t.kind === "active" && t.module === "speaking" ? "mic-outline" : kind.icon}
                    tone={t.done ? "success" : t === next ? "brand" : kind.tone}
                    title={`${MODULE[t.module] ?? kind.label} · ${what}`}
                    subtitle={t.done ? "Done · tap to review" : `${t.minutes} min · ${taskReason(t, weak).split(". ")[0].replace(/\.$/, "")}`}
                    right={t.done ? null : <IconChipArrow />}
                    onPress={() => openTask(t)}
                    last={i === tasks.length - 1}
                  />
                );
              })}
            </ListCard>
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

