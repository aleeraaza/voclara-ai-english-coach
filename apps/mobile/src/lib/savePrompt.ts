// The "Save your progress" screen opens by itself only once per guest, ever (not once per
// app launch). The flag lives on the device, keyed by the guest's user id.
import AsyncStorage from "@react-native-async-storage/async-storage";

const key = (userId: string) => `save-prompt-shown:${userId}`;

/** True the first time it's called for this guest; false afterwards (also across restarts). */
export async function claimSavePrompt(userId: string): Promise<boolean> {
  if (await AsyncStorage.getItem(key(userId))) return false;
  await AsyncStorage.setItem(key(userId), "1");
  return true;
}
