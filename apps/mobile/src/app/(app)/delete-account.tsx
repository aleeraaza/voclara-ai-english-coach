// Delete account (Google Play requires in-app deletion). Explains what is removed, warns
// that a Play subscription must be cancelled separately, and asks the student to type
// DELETE before the button works, because nothing can be recovered afterwards.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { MascotSay } from "@/components/MascotSay";
import { Button, Card, Notice, Screen, TextField, TopBar } from "@/components/ui";
import { deleteMyAccount } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { apiErrorMessage } from "@/lib/tests";
import { useIsGuest } from "@/store/useAuthStore";
import { useAppTheme } from "@/theme/useAppTheme";

const CONFIRM_WORD = "DELETE";

const REMOVED = [
  "Your profile, goals and settings",
  "Band estimates, scores and progress history",
  "Your essays and speaking recordings",
  "Your daily plan, streak and weak areas",
  "AI credits and any remaining Pro time",
];

export default function DeleteAccount() {
  const { data: profile } = useProfile();
  const guest = useIsGuest();
  const { colors } = useAppTheme();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = typed.trim().toUpperCase() === CONFIRM_WORD;
  const back = () => (router.canGoBack() ? router.back() : router.replace("/profile"));

  async function onDelete() {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      // On success the session is cleared and the root layout shows Welcome.
      await deleteMyAccount();
    } catch (e) {
      setError((await apiErrorMessage(e)).message);
      setBusy(false);
    }
  }

  return (
    <Screen
      width="form"
      footer={
        <View className="gap-2">
          <Button
            variant="danger"
            icon="trash-outline"
            label={guest ? "Delete my data" : "Delete my account"}
            onPress={() => void onDelete()}
            disabled={!ready}
            loading={busy}
          />
          <Button variant="ghost" label={guest ? "Keep my data" : "Keep my account"} onPress={back} />
        </View>
      }
    >
      <TopBar onBack={back} title={guest ? "Delete my data" : "Delete account"} />
      <View className="mt-4 gap-5">
        <MascotSay mood="worried" size={56} text="Sad to see you go! This can't be undone, so please read this first." />

        <Card className="gap-3">
          <Text className="font-bold text-base text-ink">This permanently deletes:</Text>
          {REMOVED.map((item) => (
            <View key={item} className="flex-row items-start gap-3">
              <Ionicons name="close-circle" size={20} color={colors.muted} />
              <Text className="flex-1 font-regular text-sm text-ink">{item}</Text>
            </View>
          ))}
        </Card>

        {profile?.plan_status === "pro" ? (
          <Notice text="Paying through Google Play? Cancel the subscription in the Play Store too: deleting your account doesn't stop Google's billing. Remaining Pro time isn't refunded." />
        ) : null}

        <TextField
          label={`Type ${CONFIRM_WORD} to confirm`}
          value={typed}
          onChangeText={setTyped}
          placeholder={CONFIRM_WORD}
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel={`Type ${CONFIRM_WORD} to confirm`}
        />
        {error ? <Notice text={error} /> : null}
      </View>
    </Screen>
  );
}
