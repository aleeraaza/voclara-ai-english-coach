// Saved for offline (PREMIUM_PLAN.md 5.9): sets kept on this device, answers waiting to be
// marked (sent automatically when online; lib/offline.ts) and the results just marked.
// After an offline submit the test lands here with ?queued=1.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { SkeletonTile } from "@/components/Skeleton";
import { Button, IconChip, ListCard, ListRow, PageTitle, Screen, SectionLabel, TopBar } from "@/components/ui";
import { clearSynced, flushOutbox, removeSaved, useOffline } from "@/lib/offline";
import { MAX_SAVED } from "@/lib/offlineQueue";
import { useAppTheme } from "@/theme/useAppTheme";

export default function Offline() {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
  const qc = useQueryClient();
  const { queued } = useLocalSearchParams<{ queued?: string }>();
  const state = useOffline();
  const [sending, setSending] = useState(false);
  const [stillOffline, setStillOffline] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/practice"));
  const day = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { day: "numeric", month: "short" });
  const refresh = () => qc.invalidateQueries({ queryKey: ["offline"] });

  async function sendNow() {
    setSending(true);
    setStillOffline(false);
    const before = state.data?.waiting.length ?? 0;
    const sent = await flushOutbox();
    await refresh();
    if (sent) for (const key of ["attempts", "weaknesses", "roadmap", "profile", "progress", "best-bands", "week-activity"]) void qc.invalidateQueries({ queryKey: [key] });
    setStillOffline(sent === 0 && before > 0);
    setSending(false);
  }

  const data = state.data;
  // After an offline submit: once nothing is waiting, the answers have been marked.
  const allMarked = !!data && data.waiting.length === 0 && data.synced.length > 0;
  const chevron = <Ionicons name="chevron-forward" size={18} color={colors.muted} />;

  return (
    <Screen width="form" tone="paper" footer={queued ? <Button label={t("offline.done")} onPress={() => router.replace("/practice")} /> : undefined}>
      <TopBar onBack={back} />
      <View className="gap-4 pt-2">
        {queued ? (
          <View className="items-center gap-3">
            <Mascot mood={allMarked ? "celebrate" : "hello"} size={84} />
            {allMarked ? (
              <PageTitle center title={t("offline.markedTitle")} subtitle={t("offline.markedBody")} />
            ) : (
              <PageTitle center title={t("offline.queuedTitle")} subtitle={t("offline.queuedBody")} />
            )}
          </View>
        ) : (
          <View className="px-1">
            <PageTitle title={t("offline.title")} subtitle={t("offline.subtitle")} />
          </View>
        )}

        {state.isPending ? <SkeletonTile /> : null}

        {data?.waiting.length ? (
          <View className="gap-2">
            <SectionLabel label={t("offline.waiting")} />
            <ListCard>
              {data.waiting.map((q, i) => (
                <ListRow
                  key={q.key}
                  icon="cloud-upload-outline"
                  tone="brand"
                  title={q.title}
                  subtitle={t("offline.waitingRow", { date: day(q.finishedAt) })}
                  last={i === data.waiting.length - 1}
                />
              ))}
            </ListCard>
            <Button variant="outline" label={sending ? t("offline.sending") : t("offline.sendNow")} disabled={sending} onPress={() => void sendNow()} />
            {stillOffline ? (
              <View className="rounded-field bg-brand-soft px-4 py-3">
                <Text className="font-medium text-sm text-brand-text">{t("offline.stillOffline")}</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {data?.synced.length ? (
          <View className="gap-2">
            <SectionLabel
              label={t("offline.marked")}
              right={
                <Pressable onPress={() => void clearSynced().then(refresh)} accessibilityRole="button">
                  <Text className="font-medium text-caption text-muted">{t("offline.clear")}</Text>
                </Pressable>
              }
            />
            <ListCard>
              {data.synced.map((r, i) => (
                <ListRow
                  key={r.key}
                  icon="checkmark-circle-outline"
                  title={r.title}
                  subtitle={t("offline.markedRow", { band: r.band.toFixed(1) })}
                  right={chevron}
                  onPress={() => router.push({ pathname: "/review/[id]", params: { id: r.attemptId } })}
                  last={i === data.synced.length - 1}
                />
              ))}
            </ListCard>
          </View>
        ) : null}

        {data ? (
          <View className="gap-2">
            <SectionLabel label={t("offline.saved")} />
            {data.saved.length ? (
              <ListCard>
                {data.saved.map((s, i) => (
                  <View key={s.id} className="flex-row items-center">
                    <View className="flex-1">
                      <ListRow
                        icon={s.module === "listening" ? "headset-outline" : "book-outline"}
                        title={s.title}
                        subtitle={
                          s.audioFiles
                            ? t("offline.savedRow", { date: day(s.savedAt), count: s.audioFiles })
                            : t("offline.savedRowText", { date: day(s.savedAt) })
                        }
                        onPress={() => router.push({ pathname: "/test/[id]", params: { id: s.id } })}
                        last={i === data.saved.length - 1}
                      />
                    </View>
                    <Pressable
                      onPress={() => void removeSaved(s.id).then(refresh)}
                      accessibilityRole="button"
                      accessibilityLabel={t("offline.removeLabel", { title: s.title })}
                      className="px-4 py-3 active:opacity-60"
                    >
                      <IconChip icon="trash-outline" size={32} />
                    </Pressable>
                  </View>
                ))}
              </ListCard>
            ) : (
              <Text className="px-1 font-regular text-body text-muted">{t("offline.none")}</Text>
            )}
            <Text className="px-1 font-regular text-caption text-muted">
              {t("offline.limit", { max: MAX_SAVED })}
              {Platform.OS === "web" ? ` ${t("offline.webNote")}` : ""}
            </Text>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
