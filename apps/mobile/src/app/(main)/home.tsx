// Screen 3: Home Dashboard (PRD Flow 3). Exam countdown with this week's streak strip, band
// readiness, and today's 3 personalised tasks from the daily roadmap. Before the band check
// is done, the band check is the one thing to do.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { Button, Card, IconChip, ProgressBar, Screen, SectionLabel, StatTile, Tag } from "@/components/ui";
import { readiness } from "@/lib/exam";
import { type AttemptSummary, useRecentAttempts } from "@/lib/practice";
import { daysUntil, isoDateFromToday, useProfile } from "@/lib/profile";
import { tagLabel } from "@/lib/tags";
import { type RoadmapTask, useBandCheck, useRoadmap } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

const WEEK = ["M", "T", "W", "T", "F", "S", "S"];
const KIND: Record<RoadmapTask["kind"], { label: string; icon: "flash" | "create" | "mic" | "text" }> = {
  micro: { label: "Micro-skill fix", icon: "flash" },
  active: { label: "Active practice", icon: "create" },
  vocab: { label: "Speed drill", icon: "text" },
};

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

/** Latest band per module, for readiness. */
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

function TaskCard({ task, active }: { task: RoadmapTask; active: boolean }) {
  const { colors } = useAppTheme();
  const kind = KIND[task.kind];
  const icon = task.kind === "active" && task.module === "speaking" ? "mic" : kind.icon;
  return (
    <Pressable
      onPress={() => openTask(task)}
      accessibilityRole="button"
      accessibilityLabel={`${kind.label}: ${task.title}${task.done ? ", done" : ""}`}
      className={cn(
        "flex-row items-center gap-3 rounded-card border-2 bg-card p-4 active:opacity-80",
        active ? "border-lime" : "border-line",
      )}
    >
      <IconChip icon={icon} tone={task.done ? "success" : active ? "lime" : "neutral"} />
      <View className="flex-1 gap-0.5">
        <Text className="font-medium text-xs uppercase tracking-wider text-muted">
          {kind.label}
          {task.kind === "micro" && task.skill_tag ? `: ${tagLabel(task.skill_tag)}` : ""}
        </Text>
        <Text className={cn("font-bold text-base", task.done ? "text-muted line-through" : "text-ink")}>{task.title}</Text>
        <Text className="font-regular text-xs text-muted">{task.minutes} mins</Text>
      </View>
      {task.done ? (
        <Ionicons name="checkmark-circle" size={26} color={brand.success} />
      ) : active ? (
        <View className="rounded-full bg-lime px-3 py-1.5">
          <Text className="font-bold text-xs text-charcoal">Start</Text>
        </View>
      ) : (
        <Ionicons name="chevron-forward" size={20} color={colors.muted} />
      )}
    </Pressable>
  );
}

export default function Home() {
  const { data: profile } = useProfile();
  const attempts = useRecentAttempts(60);
  const bandCheckDone = !!profile?.diagnostic_completed_at;
  const roadmap = useRoadmap(bandCheckDone);
  const bandCheck = useBandCheck();
  if (!profile) return null;

  const firstName = profile.full_name?.split(" ")[0] ?? "there";
  const initial = (profile.full_name ?? "?").charAt(0).toUpperCase();
  const examIn = daysUntil(profile.exam_date);
  const list = attempts.data ?? [];
  const ready = readiness(latestBands(list), profile.target_band);
  const week = weekActivity(list);
  const todayIdx = (new Date().getDay() + 6) % 7;
  const today = isoDateFromToday(0);
  const practisedToday = profile.last_streak_date === today;
  const atRisk = profile.streak_count > 0 && !practisedToday;
  const tasks = roadmap.data?.tasks ?? [];
  const activeIdx = tasks.findIndex((t) => !t.done);
  const checkDone = Object.keys(bandCheck.data ?? {}).length;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <Screen bottomInset={false}>
      <View className="flex-row items-center justify-between pb-2 pt-4">
        <View className="flex-1">
          <Text className="font-medium text-sm text-muted">
            {greeting}, {firstName}
          </Text>
          <Text className="font-bold text-3xl text-ink">Hi, {firstName}</Text>
        </View>
        <View className="flex-row items-center gap-2">
          <View className="flex-row items-center gap-1 rounded-full bg-orange px-3 py-1.5">
            <Ionicons name="flame" size={16} color={brand.charcoal} />
            <Text className="font-bold text-sm text-charcoal">{profile.streak_count} {profile.streak_count === 1 ? "day" : "days"}</Text>
          </View>
          <Pressable
            onPress={() => router.push("/profile")}
            accessibilityRole="button"
            accessibilityLabel="Profile"
            className="h-12 w-12 items-center justify-center rounded-full border-2 border-card bg-lime"
          >
            <Text className="font-bold text-lg text-charcoal">{initial}</Text>
          </Pressable>
        </View>
      </View>

      <View className="mt-4 gap-4 overflow-hidden rounded-card border-b-4 border-shade/20 bg-orange p-5">
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-1 gap-1">
            <Text className="font-bold text-xs uppercase tracking-wider text-charcoal">Exam countdown</Text>
            <Text className="font-bold text-2xl text-charcoal">
              {examIn === null ? "Set your exam date" : examIn === 0 ? "Exam day!" : `Exam in ${examIn} days`}
            </Text>
            <Text className="font-medium text-sm text-charcoal">
              {atRisk
                ? "Don't lose your streak! One task keeps it alive."
                : profile.streak_count > 1
                  ? "You are on fire!"
                  : practisedToday
                    ? "Streak started. Come back tomorrow to grow it."
                    : "Start your streak today."}
            </Text>
          </View>
          <Mascot mood={atRisk ? "puzzled" : "fire"} size={56} />
        </View>
        <View className="flex-row justify-between">
          {WEEK.map((d, i) => (
            <View key={i} className="items-center gap-1">
              <Text className="font-bold text-xs text-charcoal">{d}</Text>
              <View
                className={cn(
                  "h-8 w-8 items-center justify-center rounded-full",
                  week[i] ? "bg-charcoal" : i === todayIdx ? "border-2 border-charcoal bg-transparent" : "bg-charcoal/15",
                )}
              >
                {week[i] ? <Ionicons name="checkmark" size={16} color={brand.orange} /> : null}
              </View>
            </View>
          ))}
        </View>
      </View>

      {!bandCheckDone ? (
        <View className="mt-4 gap-4 rounded-card border-b-4 border-shade/40 bg-charcoal p-5">
          <View className="flex-row items-center gap-3">
            <Mascot mood="wave" size={52} glow />
            <View className="flex-1 gap-1">
              <Text className="font-bold text-xl text-white">Find your starting band</Text>
              <Text className="font-regular text-sm text-white">
                A free 15-minute check of all four skills. It builds your first daily plan.
              </Text>
            </View>
          </View>
          <Button
            variant="lime"
            label={checkDone > 0 ? `Continue band check (${checkDone} of 4 done)` : "Start free band check"}
            onPress={() => router.push("/band-check")}
          />
        </View>
      ) : null}

      <View className="mt-4 flex-row gap-3">
        <StatTile icon="flame" tone="orange" value={`${profile.streak_count}`} label="Day streak" />
        <StatTile icon="flag" tone="lime" value={profile.target_band.toFixed(1)} label="Target band" />
        <StatTile icon="trophy" tone="purple" value={`${profile.longest_streak}`} label="Best streak" />
      </View>

      <Card className="mt-4 gap-3">
        <View className="flex-row items-center justify-between">
          <SectionLabel label="Band readiness" />
          <Text className="font-bold text-2xl text-ink">{Math.round(ready * 100)}%</Text>
        </View>
        <ProgressBar value={ready} />
        <Text className="font-regular text-sm text-muted">
          {list.length
            ? `${Math.round(ready * 100)}% ready for Band ${profile.target_band.toFixed(1)}, from your latest band in each skill.`
            : "Complete your band check to see how close you are."}
        </Text>
      </Card>

      {bandCheckDone ? (
        <>
          <View className="mt-6 flex-row items-center justify-between">
            <SectionLabel label="Today's 3 tasks" />
            {roadmap.data ? <Tag tone={roadmap.data.is_completed ? "success" : "neutral"} label={`${roadmap.data.completed_count}/3 done`} /> : null}
          </View>
          <View className="mt-3 gap-3">
            {roadmap.isPending ? <Text className="font-regular text-sm text-muted">Building your plan...</Text> : null}
            {roadmap.isError ? (
              <Text className="font-regular text-sm text-danger">Couldn&apos;t load today&apos;s plan. Pull down to retry.</Text>
            ) : null}
            {tasks.map((t, i) => (
              <TaskCard key={`${t.kind}-${t.test_id}`} task={t} active={i === activeIdx} />
            ))}
            {roadmap.data?.is_completed ? (
              <View className="flex-row items-center gap-3 rounded-card bg-lime/20 p-4">
                <Mascot mood="celebrate" size={36} />
                <Text className="flex-1 font-bold text-base text-ink">All done for today. See you tomorrow!</Text>
              </View>
            ) : null}
          </View>
        </>
      ) : null}
    </Screen>
  );
}
