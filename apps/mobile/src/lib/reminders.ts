// Daily study reminder (Profile, PRD Screen B1): one local notification a day. Not on web.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { AndroidImportance, SchedulableTriggerInputTypes } from "expo-notifications";
import { Platform } from "react-native";

const KEY = "reminder-time";
export const REMINDER_TIMES = ["off", "07:00", "13:00", "20:00", "22:00"] as const;
export type ReminderTime = (typeof REMINDER_TIMES)[number];

export const remindersSupported = Platform.OS !== "web";

export function reminderLabel(t: ReminderTime): string {
  if (t === "off") return "Off";
  const [h, m] = t.split(":").map(Number);
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export async function getReminder(): Promise<ReminderTime> {
  const v = await AsyncStorage.getItem(KEY);
  return (REMINDER_TIMES as readonly string[]).includes(v ?? "") ? (v as ReminderTime) : "off";
}

/** Saves the time and (re)schedules the reminder. Returns false if permission was refused. */
export async function setReminder(t: ReminderTime): Promise<boolean> {
  if (!remindersSupported) return false;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (t === "off") {
    await AsyncStorage.setItem(KEY, t);
    return true;
  }
  const perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) return false;
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("reminders", {
      name: "Study reminders",
      importance: AndroidImportance.DEFAULT,
    });
  }
  const [hour, minute] = t.split(":").map(Number);
  await Notifications.scheduleNotificationAsync({
    content: { title: "Time for today's 3 tasks", body: "Keep your streak alive. It only takes a few minutes." },
    trigger: { type: SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: "reminders" },
  });
  await AsyncStorage.setItem(KEY, t);
  return true;
}
