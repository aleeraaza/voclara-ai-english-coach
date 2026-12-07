// Screen B1: Profile & Settings. Who you are and your goal in one row, one highlighted row
// (save progress for guests, Pro for free accounts), then grouped settings rows with the
// current value on the right. No nested cards.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { type ReactNode, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { IconChip, ListCard, ListRow, Screen } from "@/components/ui";
import { confirmAsync, notify } from "@/lib/confirm";
import { useProfile, useUpdateProfile } from "@/lib/profile";
import { getReminder, REMINDER_TIMES, type ReminderTime, reminderLabel, remindersSupported, setReminder } from "@/lib/reminders";
import { supabase } from "@/lib/supabase";
import { useIsGuest } from "@/store/useAuthStore";
import { useAppTheme } from "@/theme/useAppTheme";

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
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

function Group({ children }: { children: ReactNode }) {
  return <View className="mt-4">{children}</View>;
}

export default function Profile() {
  const { data: profile } = useProfile();
  const update = useUpdateProfile();
  const guest = useIsGuest();
  const { scheme, colors, setPreference } = useAppTheme();
  const [reminder, setReminderState] = useState<ReminderTime>("off");
  useEffect(() => {
    void getReminder().then(setReminderState);
  }, []);
  if (!profile) return null;

  async function cycleReminder() {
    const next = REMINDER_TIMES[(REMINDER_TIMES.indexOf(reminder) + 1) % REMINDER_TIMES.length];
    const ok = await setReminder(next);
    if (ok) setReminderState(next);
    else notify("Notifications are off", "Allow notifications for this app in your phone settings to get reminders.");
  }

  // A guest has no email to log back in with, so logging out deletes their progress for good.
  async function onLogOut() {
    if (guest && !(await confirmAsync("Leave guest mode?", "Your band estimate, plan and streak will be lost. Save your progress first to keep them."))) {
      return;
    }
    await supabase.auth.signOut();
  }

  const pro = profile.plan_status === "pro";
  const goalLine = [
    profile.test_type === "academic" ? "Academic" : "General Training",
    `target ${profile.target_band.toFixed(1)}`,
    profile.exam_date ? formatDate(profile.exam_date) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const chevron = <Ionicons name="chevron-forward" size={18} color={colors.muted} />;
  const stepper = (delta: -1 | 1) => {
    const off = delta < 0 ? profile.weekly_goal_days <= 3 : profile.weekly_goal_days >= 7;
    return (
      <Pressable
        onPress={() => update.mutate({ weekly_goal_days: profile.weekly_goal_days + delta })}
        disabled={off || update.isPending}
        accessibilityRole="button"
        accessibilityLabel={delta < 0 ? "Fewer days" : "More days"}
        hitSlop={8}
        className={`h-8 w-8 items-center justify-center rounded-full border border-line ${off ? "opacity-40" : ""}`}
      >
        <Ionicons name={delta < 0 ? "remove" : "add"} size={16} color={colors.ink} />
      </Pressable>
    );
  };

  return (
    <Screen bottomInset={false}>
      <View className="h-16 justify-center">
        <Text className="font-bold text-2xl text-ink">Profile</Text>
      </View>

      <View className="flex-row items-center gap-3">
        <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-lime/25">
          <Mascot mood="wave" size={36} still />
        </View>
        <View className="flex-1">
          <Text className="font-semibold text-base text-ink" numberOfLines={1}>
            {profile.full_name ?? (guest ? "Guest" : "Student")}
          </Text>
          <Text className="font-regular text-[13px] text-muted" numberOfLines={1}>
            {goalLine}
          </Text>
        </View>
        <Pressable onPress={() => router.push("/edit-goal")} accessibilityRole="button" accessibilityLabel="Edit goal" hitSlop={10}>
          <Text className="font-semibold text-sm text-ink">Edit</Text>
        </Pressable>
      </View>

      {/* One highlighted row: a guest's job here is saving their progress (AI credits and Pro
          only work on a saved account); a free account sees Pro. */}
      {guest || !pro ? (
        <Pressable
          onPress={() => router.push(guest ? "/save-progress" : "/paywall")}
          accessibilityRole="button"
          className="mt-5 flex-row items-center gap-3 rounded-card bg-lime/15 p-3.5 active:opacity-80"
        >
          <IconChip icon={guest ? "cloud-upload-outline" : "sparkles-outline"} tone="lime" size={36} />
          <View className="flex-1">
            <Text className="font-semibold text-[15px] text-ink">{guest ? "Save your progress" : "Go Pro"}</Text>
            <Text className="font-regular text-[13px] text-muted">
              {guest ? "Keep your band, plan and streak, and unlock AI feedback. Free." : "Unlimited AI grading and full mock tests"}
            </Text>
          </View>
          {chevron}
        </Pressable>
      ) : null}

      <Group>
        <ListCard>
          <ListRow
            icon="calendar-outline"
            tone="orange"
            title="Weekly goal"
            subtitle={`${profile.weekly_goal_days} days a week`}
            right={
              <View className="flex-row items-center gap-2">
                {stepper(-1)}
                {stepper(1)}
              </View>
            }
          />
          {guest ? null : (
            <ListRow
              icon="sparkles-outline"
              tone="purple"
              title="AI checks left"
              subtitle={
                pro
                  ? `${profile.speaking_credits} speaking · unlimited writing`
                  : `${profile.speaking_credits} speaking · ${profile.writing_credits} writing`
              }
              right={<Value text="Top up" />}
              onPress={() => router.push("/paywall")}
            />
          )}
          <ListRow
            icon="gift-outline"
            tone="lime"
            title="Invite friends"
            subtitle="You both get a free speaking check"
            right={chevron}
            onPress={() => router.push("/invite")}
          />
          <ListRow
            icon="language-outline"
            tone="success"
            title="Explanations"
            right={<Value text={profile.explanation_lang === "en" ? "English" : "+ Urdu/Hindi"} />}
            onPress={() => update.mutate({ explanation_lang: profile.explanation_lang === "en" ? "ur_hi" : "en" })}
            last
          />
        </ListCard>
      </Group>

      <Group>
        <ListCard>
          <ListRow
            icon={scheme === "dark" ? "moon-outline" : "sunny-outline"}
            tone="orange"
            title="Theme"
            right={<Value text={scheme === "dark" ? "Dark" : "Light"} />}
            onPress={() => setPreference(scheme === "dark" ? "light" : "dark")}
            last={!remindersSupported && guest}
          />
          {remindersSupported ? (
            <ListRow
              icon="notifications-outline"
              tone="purple"
              title="Daily reminder"
              right={<Value text={reminderLabel(reminder)} />}
              onPress={() => void cycleReminder()}
              last={guest}
            />
          ) : null}
          {guest ? null : (
            <ListRow
              icon="card-outline"
              tone="lime"
              title="Subscription"
              right={<Value text={pro && profile.pro_until ? `Pro until ${new Date(profile.pro_until).toLocaleDateString()}` : "Free plan"} />}
              onPress={() => router.push("/paywall")}
              last
            />
          )}
        </ListCard>
      </Group>

      <Group>
        <ListCard>
          <ListRow icon="shield-checkmark-outline" title="Privacy policy" right={chevron} onPress={() => router.push("/privacy")} />
          <ListRow icon="document-text-outline" title="Terms of use" right={chevron} onPress={() => router.push("/terms")} last />
        </ListCard>
      </Group>

      <Group>
        <ListCard>
          <ListRow icon="log-out-outline" title={guest ? "Leave guest mode" : "Log out"} danger onPress={() => void onLogOut()} />
          <ListRow
            icon="trash-outline"
            title={guest ? "Delete my data" : "Delete account"}
            danger
            last
            onPress={() => router.push("/delete-account")}
          />
        </ListCard>
      </Group>
    </Screen>
  );
}
