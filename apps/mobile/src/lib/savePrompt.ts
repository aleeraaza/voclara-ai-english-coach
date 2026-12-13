// The "Save your progress" screen opens by itself only once per guest, ever (not once per
// app launch), and only once there is something to save: after the band-check result or
// the first finished daily session, never straight after onboarding. The flag lives on the
// device, keyed by the guest's user id.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";

const key = (userId: string) => `save-prompt-shown:${userId}`;

/** True the first time it's called for this guest; false afterwards (also across restarts). */
export async function claimSavePrompt(userId: string): Promise<boolean> {
  if (await AsyncStorage.getItem(key(userId))) return false;
  await AsyncStorage.setItem(key(userId), "1");
  return true;
}

/** Goes Home; a guest who hasn't been asked yet gets "Save your progress" on top. */
export async function goHomeAfterProgress(userId: string | undefined, guest: boolean): Promise<void> {
  router.replace("/home");
  if (guest && userId && (await claimSavePrompt(userId))) router.push("/save-progress");
}
