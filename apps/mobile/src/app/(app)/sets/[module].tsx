// One skill's sets (Bento design, screen 14): a short line on how this skill is marked, a
// stats tile, your AI checks left (Writing, Speaking), filter chips, then one tile per set
// with Free / Pro / New labels or your best band. Writing can filter Academic or General.
// Reading and Listening sets have a save button for offline practice (lib/offline.ts).
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { SkeletonTile } from "@/components/Skeleton";
import { Chip, PageTitle, Screen, Tag, Tile, TopBar } from "@/components/ui";
import { formatSkill, skillBands } from "@/lib/bands";
import { useModelAnswerIds } from "@/lib/modelAnswer";
import { canSaveModule, SaveError, saveTest, useOffline } from "@/lib/offline";
import { MAX_SAVED } from "@/lib/offlineQueue";
import { type Module, useRecentAttempts } from "@/lib/practice";
import { useProfile } from "@/lib/profile";
import { MODULE_LABEL } from "@/lib/tags";
import { useBestBands, useTestList } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

const MODULES: Module[] = ["listening", "reading", "writing", "speaking"];
function lastPractised(iso: string | undefined, t: TFunction): string {
  if (!iso) return t("sets.notYet");
  const d = new Date(iso);
  const days = Math.round(
    (new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) /
      86_400_000,
  );
  return days <= 0
    ? t("sets.today")
    : days === 1
      ? t("sets.yesterday")
      : t("sets.daysAgo", { count: days });
}

/** Save for offline, or a tick when saved (opens Saved for offline). */
function SaveButton({
  id,
  title,
  saved,
  onError,
}: {
  id: string;
  title: string;
  saved: boolean;
  onError: (message: string) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function save() {
    if (saved) {
      router.push("/offline");
      return;
    }
    setBusy(true);
    try {
      await saveTest(id);
      await qc.invalidateQueries({ queryKey: ["offline"] });
    } catch (e) {
      onError(
        e instanceof SaveError && e.message === "full"
          ? t("offline.full", { max: MAX_SAVED })
          : t("offline.saveFailed"),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Pressable
      onPress={() => void save()}
      disabled={busy}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={
        saved
          ? t("offline.savedLabel", { title })
          : t("offline.save", { title })
      }
      className="h-9 w-9 items-center justify-center rounded-full bg-field active:opacity-70"
    >
      {busy ? (
        <ActivityIndicator size="small" color={colors.muted} />
      ) : (
        <Ionicons
          name={saved ? "cloud-done" : "cloud-download-outline"}
          size={18}
          color={saved ? colors.accentText : colors.muted}
        />
      )}
    </Pressable>
  );
}

/** Opens the model answer (free to read, even for a locked set). */
function ModelButton({ id, title }: { id: string; title: string }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/model/[id]", params: { id } })}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={`${t("modelAnswer.open")}: ${title}`}
      className="h-9 w-9 items-center justify-center rounded-full bg-field active:opacity-70"
    >
      <Ionicons name="document-text-outline" size={18} color={colors.muted} />
    </Pressable>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View className="flex-1 gap-0.5">
      <Text className="font-regular text-xs text-muted">{label}</Text>
      <Text className="font-bold text-[20px] text-ink" numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

type Status = "all" | "new" | "done";
type Kind = "all" | "academic" | "general";

export default function SetList() {
  const { module: raw } = useLocalSearchParams<{ module: string }>();
  const module = (MODULES as string[]).includes(raw ?? "")
    ? (raw as Module)
    : "reading";
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { data: profile } = useProfile();
  const offline = useOffline();
  const modelIds = useModelAnswerIds();
  const [saveError, setSaveError] = useState<string | null>(null);
  const savable = canSaveModule(module);
  const savedIds = new Set((offline.data?.saved ?? []).map((x) => x.id));
  const list = useTestList(module);
  const best = useBestBands();
  const recent = useRecentAttempts(40);
  const [kind, setKind] = useState<Kind>("all");
  const [status, setStatus] = useState<Status>("all");
  const pro = profile?.plan_status === "pro";
  const metered = module === "writing" || module === "speaking";
  const sets = (list.data ?? [])
    .filter(
      (t) => kind === "all" || t.test_type === "both" || t.test_type === kind,
    )
    .filter(
      (t) => status === "all" || (status === "done") === !!best.data?.[t.id],
    );
  const mine = (recent.data ?? []).filter((a) => a.module === module);
  const skill = skillBands(recent.data ?? [])[module];
  const credits =
    (module === "writing"
      ? profile?.writing_credits
      : profile?.speaking_credits) ?? 0;

  return (
    <Screen width="form">
      <TopBar
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace("/practice")
        }
      />
      <View className="gap-3 pt-1">
        <View className="px-1 pb-1">
          <PageTitle
            title={MODULE_LABEL[module]}
            subtitle={t(`sets.about.${module}`)}
          />
        </View>

        <View className="flex-row gap-2 rounded-card bg-card p-4">
          <Stat
            value={skill ? formatSkill(skill) : "–"}
            label={t("sets.recentBand")}
          />
          <Stat value={`${mine.length}`} label={t("sets.setsDone")} />
          <Stat
            value={lastPractised(mine[0]?.created_at, t)}
            label={t("sets.lastPractised")}
          />
        </View>

        {metered ? (
          <View className="flex-row items-center gap-3 rounded-card bg-brand-soft p-4">
            {/* Bun warns when the checks are about to run out. */}
            {!(pro && module === "writing") && credits <= 1 ? <Mascot mood="warn" size={44} /> : null}
            <Text className="flex-1 font-medium text-sm text-brand-text">
              {pro && module === "writing"
                ? t("sets.unlimited")
                : module === "writing"
                  ? t("sets.essayChecks", { count: credits })
                  : t("sets.speakingChecks", { count: credits })}
            </Text>
          </View>
        ) : null}

        <View className="flex-row flex-wrap gap-2 pt-1">
          {module === "writing"
            ? (["all", "academic", "general"] as const).map((f) => (
                <Chip
                  key={f}
                  label={t(`sets.${f}`)}
                  selected={kind === f}
                  onPress={() => setKind(f)}
                />
              ))
            : (["all", "new", "done"] as const).map((f) => (
                <Chip
                  key={f}
                  label={t(`sets.${f}`)}
                  selected={status === f}
                  onPress={() => setStatus(f)}
                />
              ))}
          {savable && offline.data?.saved.length ? (
            <Chip
              label={t("sets.savedForOffline")}
              selected={false}
              onPress={() => router.push("/offline")}
            />
          ) : null}
        </View>
        {saveError ? (
          <Text className="px-1 font-regular text-sm text-danger">
            {saveError}
          </Text>
        ) : null}

        {list.isPending ? [0, 1, 2].map((i) => <SkeletonTile key={i} />) : null}
        {list.isError ? (
          <Text className="px-1 font-regular text-sm text-danger">
            {t("sets.loadError")}
          </Text>
        ) : null}
        {list.isSuccess && !sets.length ? (
          <Text className="px-1 font-regular text-sm text-muted">
            {t("sets.empty")}
          </Text>
        ) : null}

        {sets.map((item) => {
          const locked = !pro && !metered && !item.is_free;
          const b = best.data?.[item.id];
          const minutes = item.time_limit_seconds
            ? ` · ${t("sets.minutes", { count: Math.round(item.time_limit_seconds / 60) })}`
            : "";
          const level =
            item.difficulty.charAt(0).toUpperCase() + item.difficulty.slice(1);
          const canSaveThis = savable && !locked;
          const hasModel = !!modelIds.data?.has(item.id);
          return (
            // The save (or model answer) button sits over the tile, not inside it (a button can't hold a button).
            <View key={item.id} className="relative">
              <Tile
                onPress={() =>
                  locked
                    ? router.push({
                        pathname: "/paywall",
                        params: { from: "sets" },
                      })
                    : router.push({
                        pathname: "/test/[id]",
                        params: { id: item.id },
                      })
                }
                label={`${item.title}. ${locked ? t("sets.pro") : b ? t("sets.tileDone", { band: b.best.toFixed(1) }) : `${level}${minutes}`}`}
                className={cn(
                  "gap-1.5",
                  locked && "opacity-70",
                  (canSaveThis || hasModel) && "pr-16",
                )}
              >
                <View className="flex-row items-center gap-3">
                  <Text
                    className="flex-1 font-semibold text-[16px] text-ink"
                    numberOfLines={2}
                  >
                    {item.title}
                  </Text>
                  {locked ? (
                    <Ionicons
                      name="lock-closed-outline"
                      size={18}
                      color={colors.muted}
                    />
                  ) : b ? (
                    <Text className="font-bold text-base text-ink">
                      {b.best.toFixed(1)}
                    </Text>
                  ) : item.is_free && !pro && !metered ? (
                    <Tag label={t("sets.free")} />
                  ) : (
                    <Tag label={t("sets.new")} tone="brand" />
                  )}
                </View>
                <Text className="font-regular text-caption text-muted">
                  {locked
                    ? `${level}${minutes} · ${t("sets.pro")}`
                    : b
                      ? t("sets.tryAgain")
                      : `${level}${minutes}`}
                </Text>
              </Tile>
              {canSaveThis ? (
                <View className="absolute right-4 top-3.5">
                  <SaveButton
                    id={item.id}
                    title={item.title}
                    saved={savedIds.has(item.id)}
                    onError={setSaveError}
                  />
                </View>
              ) : hasModel ? (
                <View className="absolute right-4 top-3.5">
                  <ModelButton id={item.id} title={item.title} />
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
