// Screen B1: Profile & Settings. Layout from the Stitch "Profile" screen: a bright account
// card, a credits card, then grouped settings lists.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { ListCard, ListRow, PageTitle, ProgressBar, Screen, SectionLabel, StatTile } from "@/components/ui";
import { notify } from "@/lib/confirm";
import { daysUntil, type ExplanationLang, useProfile, useUpdateProfile } from "@/lib/profile";
import {
  getReminder,
  REMINDER_TIMES,
  type ReminderTime,
  reminderLabel,
  remindersSupported,
  setReminder,
} from "@/lib/reminders";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";
import { useAppTheme } from "@/theme/useAppTheme";

const FREE_SPEAKING_CREDITS = 2;
const PRO_SPEAKING_CREDITS = 20;

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View className="flex-row rounded-full border-2 border-line bg-field p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            accessibilityLabel={o.label}
            className={`flex-1 items-center rounded-full px-3 py-2 ${active ? "bg-lime" : ""}`}
          >
            <Text className={`font-bold text-sm ${active ? "text-charcoal" : "text-muted"}`}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function Profile() {
  const { data: profile } = useProfile();
  const update = useUpdateProfile();
  const email = useAuthStore((s) => s.session?.user.email);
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

  const pro = profile.plan_status === "pro";
  const totalCredits = pro ? PRO_SPEAKING_CREDITS : FREE_SPEAKING_CREDITS;
  const examIn = daysUntil(profile.exam_date);

  return (
    <Screen bottomInset={false}>
      <View className="pb-2 pt-4">
        <PageTitle title="Profile" />
      </View>

      <View className="mt-4 flex-row items-center gap-3.5 rounded-card border-b-4 border-shade/20 bg-lime p-5">
        <View className="h-14 w-14 items-center justify-center rounded-full bg-charcoal">
          <Text className="font-bold text-2xl text-lime">{(profile.full_name ?? "?").charAt(0).toUpperCase()}</Text>
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="font-bold text-lg text-charcoal" numberOfLines={1}>
            {profile.full_name ?? "Student"}
          </Text>
          <Text className="font-regular text-sm text-charcoal" numberOfLines={1}>
            {email}
          </Text>
        </View>
        {pro ? (
          <View className="rounded-full bg-charcoal px-3 py-1">
            <Text className="font-bold text-xs text-lime">Pro Member</Text>
          </View>
        ) : (
          <Pressable onPress={() => router.push("/paywall")} accessibilityRole="button" className="rounded-full bg-orange px-3 py-1.5">
            <Text className="font-bold text-xs text-charcoal">Upgrade</Text>
          </Pressable>
        )}
      </View>

      <View className="mt-6 flex-row items-center justify-between">
        <SectionLabel label="My IELTS goal" />
        <Pressable onPress={() => router.push("/edit-goal")} accessibilityRole="button" accessibilityLabel="Edit goal" hitSlop={10} className="flex-row items-center gap-1">
          <Ionicons name="pencil" size={14} color={colors.accentText} />
          <Text className="font-bold text-sm text-accent-text">Edit</Text>
        </Pressable>
      </View>
      <View className="mt-2 flex-row gap-3">
        <StatTile value={profile.test_type === "academic" ? "Academic" : "General"} label="Test" />
        <StatTile value={profile.target_band.toFixed(1)} label="Target band" />
        <StatTile value={examIn === null ? "Not set" : `${examIn} days`} label="Exam in" />
      </View>

      <View className="mt-4 gap-2.5 rounded-card border-b-4 border-shade/40 bg-charcoal p-5">
        <View className="flex-row items-center justify-between">
          <Text className="font-bold text-base text-white">AI Speaking Credits</Text>
          <Pressable onPress={() => router.push("/paywall")} accessibilityRole="button" className="rounded-full bg-purple px-3 py-1.5">
            <Text className="font-bold text-xs text-white">+ Top Up</Text>
          </Pressable>
        </View>
        <Text className="font-bold text-2xl text-white">
          {profile.speaking_credits} / {Math.max(totalCredits, profile.speaking_credits)} left
        </Text>
        <ProgressBar value={profile.speaking_credits / Math.max(totalCredits, profile.speaking_credits, 1)} tone="purple" />
        <Text className="font-regular text-sm text-white">
          Each credit grades one Speaking test.{" "}
          {pro ? "Essay grading is unlimited." : `${profile.writing_credits} free essay check${profile.writing_credits === 1 ? "" : "s"} left.`}
        </Text>
      </View>

      <View className="mt-6">
        <SectionLabel label="Learning" />
      </View>
      <View className="mt-2">
        <ListCard>
          <ListRow icon="language-outline" tone="lime" title="Explanation language" last />
          <View className="px-4 pb-4">
            <Segmented<ExplanationLang>
              options={[
                { value: "en", label: "English" },
                { value: "ur_hi", label: "Urdu + Hindi" },
              ]}
              value={profile.explanation_lang}
              onChange={(v) => update.mutate({ explanation_lang: v })}
            />
          </View>
        </ListCard>
      </View>

      <View className="mt-6">
        <SectionLabel label="App" />
      </View>
      <View className="mt-2">
        <ListCard>
          <ListRow icon={scheme === "dark" ? "moon-outline" : "sunny-outline"} tone="orange" title="App theme" last />
          <View className="border-b-2 border-line px-4 pb-4">
            <Segmented
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
              value={scheme}
              onChange={(v) => setPreference(v)}
            />
          </View>
          {remindersSupported ? (
            <ListRow
              icon="notifications-outline"
              tone="purple"
              title="Daily study reminder"
              onPress={() => void cycleReminder()}
              right={
                <View className="rounded-full bg-field px-3 py-1">
                  <Text className="font-bold text-sm text-ink">{reminderLabel(reminder)}</Text>
                </View>
              }
            />
          ) : null}
          <ListRow
            icon="card-outline"
            tone="lime"
            title="Manage subscription"
            subtitle={pro && profile.pro_until ? `Pro until ${new Date(profile.pro_until).toLocaleDateString()}` : "Free plan"}
            onPress={() => router.push("/paywall")}
            right={<Ionicons name="chevron-forward" size={20} color={colors.muted} />}
          />
          <ListRow
            icon="log-out-outline"
            title="Log out"
            danger
            last
            onPress={() => void supabase.auth.signOut()}
            right={<Ionicons name="chevron-forward" size={20} color={colors.muted} />}
          />
        </ListCard>
      </View>
    </Screen>
  );
}
