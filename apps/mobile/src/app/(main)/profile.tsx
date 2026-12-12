// Profile (Bento design, screen 27). Opens from the avatar on Today. Who you are, a tile with
// your streak, target and exam date (tap to edit the goal), one highlighted row (save
// progress for guests, Pro for free accounts), then grouped settings with the current value
// on the right.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { SkeletonPage } from "@/components/Skeleton";
import { ListCard, ListRow, Screen, SectionLabel, Tile, TopBar } from "@/components/ui";
import { confirmAsync, notify } from "@/lib/confirm";
import { useIsExaminer } from "@/lib/examinerReview";
import { useOffline } from "@/lib/offline";
import { useProfile, useUpdateProfile } from "@/lib/profile";
import { getReminder, REMINDER_TIMES, type ReminderTime, reminderLabel, remindersSupported, setReminder } from "@/lib/reminders";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { useIsGuest } from "@/store/useAuthStore";
import { useAppTheme } from "@/theme/useAppTheme";

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** The value on the right of a settings row, then a chevron. */
function Value({ text }: { text: string }) {
  const { colors } = useAppTheme();
  return (
    <View className="flex-row items-center gap-1">
      <Text className="font-regular text-sm text-muted">{text}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1 gap-0.5">
      <Text className="font-regular text-xs text-muted">{label}</Text>
      <Text className="font-bold text-[20px] text-ink" numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export default function Profile() {
  const { t } = useTranslation();
  const { data: profile } = useProfile();
  const offline = useOffline();
  const update = useUpdateProfile();
  const guest = useIsGuest();
  const isExaminer = useIsExaminer(!guest);
  const { colors } = useAppTheme();
  const [reminder, setReminderState] = useState<ReminderTime>("off");
  useEffect(() => {
    void getReminder().then(setReminderState);
  }, []);
  if (!profile)
    return (
      <Screen width="form">
        <SkeletonPage tiles={4} />
      </Screen>
    );

  async function cycleReminder() {
    const next = REMINDER_TIMES[(REMINDER_TIMES.indexOf(reminder) + 1) % REMINDER_TIMES.length];
    const ok = await setReminder(next);
    if (ok) setReminderState(next);
    else notify(t("profile.notificationsOffTitle"), t("profile.notificationsOffBody"));
  }

  // A guest has no email to log back in with, so logging out deletes their progress for good.
  async function onLogOut() {
    if (guest && !(await confirmAsync(t("profile.leaveGuestTitle"), t("profile.leaveGuestBody")))) return;
    await supabase.auth.signOut();
  }

  const pro = profile.plan_status === "pro";
  const name = profile.full_name ?? (guest ? t("common.guest") : t("common.student"));
  const chevron = <Ionicons name="chevron-forward" size={18} color={colors.muted} />;
  const stepper = (delta: -1 | 1) => {
    const off = delta < 0 ? profile.weekly_goal_days <= 3 : profile.weekly_goal_days >= 7;
    return (
      <Pressable
        onPress={() => update.mutate({ weekly_goal_days: profile.weekly_goal_days + delta })}
        disabled={off || update.isPending}
        accessibilityRole="button"
        accessibilityLabel={delta < 0 ? t("profile.fewerDays") : t("profile.moreDays")}
        hitSlop={8}
        className={cn("h-8 w-8 items-center justify-center rounded-full bg-field", off && "opacity-40")}
      >
        <Ionicons name={delta < 0 ? "remove" : "add"} size={16} color={colors.ink} />
      </Pressable>
    );
  };

  return (
    <Screen width="form">
      <TopBar onBack={() => (router.canGoBack() ? router.back() : router.replace("/home"))} />

      <View className="gap-3">
        <View className="flex-row items-center gap-4 px-1 pb-2">
          <View className="h-16 w-16 items-center justify-center rounded-full bg-brand">
            <Text className="font-bold text-title text-white">{name.charAt(0).toUpperCase()}</Text>
          </View>
          <View className="flex-1">
            <Text className="font-bold text-title text-ink" numberOfLines={1}>
              {name}
            </Text>
            <Text className="font-regular text-caption text-muted" numberOfLines={1}>
              {profile.test_type === "academic" ? t("profile.academic") : t("profile.general")}
            </Text>
          </View>
        </View>

        <Tile onPress={() => router.push("/edit-goal")} label={t("profile.editGoal")} className="gap-3">
          <View className="flex-row">
            <Stat label={t("profile.streak")} value={`${profile.streak_count}`} />
            <Stat label={t("profile.target")} value={profile.target_band.toFixed(1)} />
            <Stat label={t("profile.exam")} value={profile.exam_date ? formatDate(profile.exam_date) : t("profile.noDate")} />
          </View>
          <Text className="font-semibold text-caption text-brand-text">{t("profile.editGoal")}</Text>
        </Tile>

        {/* One highlighted tile: a guest's job here is saving their progress (AI credits and
            Pro only work on a saved account); a free account sees Pro. */}
        {guest || !pro ? (
          <Tile
            tone="brand"
            onPress={() => router.push(guest ? "/save-progress" : "/paywall")}
            label={guest ? t("profile.saveTitle") : t("profile.proTitle")}
            className="flex-row items-center gap-3"
          >
            <View className="flex-1 gap-0.5">
              <Text className="font-semibold text-[17px] text-white">{guest ? t("profile.saveTitle") : t("profile.proTitle")}</Text>
              <Text className="font-regular text-caption text-white/85">{guest ? t("profile.saveSub") : t("profile.proSub")}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
          </Tile>
        ) : null}

        <SectionLabel label={t("profile.study")} />
        <ListCard>
          <ListRow
            icon="calendar-outline"
            title={t("profile.weeklyGoal")}
            subtitle={t("profile.weeklyGoalValue", { count: profile.weekly_goal_days })}
            right={
              <View className="flex-row items-center gap-2">
                {stepper(-1)}
                {stepper(1)}
              </View>
            }
          />
          {remindersSupported ? (
            <ListRow
              icon="notifications-outline"
              title={t("profile.reminder")}
              right={<Value text={reminderLabel(reminder)} />}
              onPress={() => void cycleReminder()}
            />
          ) : null}
          <ListRow
            icon="cloud-download-outline"
            title={t("offline.profileRow")}
            subtitle={t("offline.profileRowSub", { count: offline.data?.saved.length ?? 0 })}
            right={chevron}
            onPress={() => router.push("/offline")}
          />
          <ListRow
            icon="id-card-outline"
            title={t("testDay.profileRow")}
            subtitle={t("testDay.profileRowSub")}
            right={chevron}
            onPress={() => router.push("/guide")}
            last={!isExaminer.data}
          />
          {isExaminer.data ? (
            <ListRow
              icon="checkmark-done-outline"
              title={t("examiner.profileRow")}
              subtitle={t("examiner.profileRowSub")}
              right={chevron}
              onPress={() => router.push("/examiner")}
              last
            />
          ) : null}
        </ListCard>

        {guest ? null : (
          <>
            <SectionLabel label={t("profile.account")} />
            <ListCard>
              <ListRow
                icon="sparkles-outline"
                title={t("profile.checksLeft")}
                subtitle={
                  pro
                    ? t("profile.checksPro", { speaking: profile.speaking_credits })
                    : t("profile.checksFree", { speaking: profile.speaking_credits, writing: profile.writing_credits })
                }
                right={<Value text={t("profile.topUp")} />}
                onPress={() => router.push("/paywall")}
              />
              <ListRow
                icon="card-outline"
                title={t("profile.subscription")}
                right={
                  <Value
                    text={pro && profile.pro_until ? t("profile.proUntil", { date: new Date(profile.pro_until).toLocaleDateString() }) : t("profile.freePlan")}
                  />
                }
                onPress={() => router.push("/paywall")}
              />
              <ListRow
                icon="gift-outline"
                tone="brand"
                title={t("profile.invite")}
                subtitle={t("profile.inviteSub")}
                right={chevron}
                onPress={() => router.push("/invite")}
                last
              />
            </ListCard>
          </>
        )}

        <SectionLabel label={t("profile.about")} />
        <ListCard>
          <ListRow icon="shield-checkmark-outline" title={t("profile.privacy")} right={chevron} onPress={() => router.push("/privacy")} />
          <ListRow icon="document-text-outline" title={t("profile.terms")} right={chevron} onPress={() => router.push("/terms")} last />
        </ListCard>

        <ListCard>
          <ListRow icon="log-out-outline" title={guest ? t("profile.leaveGuest") : t("profile.logOut")} danger onPress={() => void onLogOut()} />
          <ListRow
            icon="trash-outline"
            title={guest ? t("profile.deleteData") : t("profile.deleteAccount")}
            danger
            last
            onPress={() => router.push("/delete-account")}
          />
        </ListCard>

        <Text className="px-4 pt-1 text-center font-regular text-xs text-muted">{t("profile.disclaimer")}</Text>
      </View>
    </Screen>
  );
}
