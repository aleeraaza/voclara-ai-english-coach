// Screen A4: Forgot Password
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { useFormMascot } from "@/components/useFormMascot";
import { Button, Card, LinkButton, Notice, PageTitle, Screen, TextField, TopBar } from "@/components/ui";
import { authErrorMessage, isValidEmail } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";

export default function ForgotPassword() {
  const setPending = useAuthStore((s) => s.setPending);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const buddy = useFormMascot({ email }, { error, busy });

  async function onSend() {
    setError(null);
    setBusy(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim());
    setBusy(false);
    if (err) {
      setError(authErrorMessage(err));
      return;
    }
    setPending(email.trim(), "recovery");
    router.push("/verify-otp");
  }

  return (
    <Screen width="auth">
      <TopBar onBack={() => router.back()} />
      <View className="flex-1 justify-center gap-6 py-4">
        <View className="items-center gap-3">
          {/* Puzzled until the student starts typing: they've forgotten something. */}
          <Mascot mood={buddy.mood === "wave" ? "oops" : buddy.mood} look={buddy.look} size={72} />
          <PageTitle
            center
            title="Forgot Password?"
            subtitle="Enter your registered email and we will send you a 6-digit verification code."
          />
        </View>
        <Card className="gap-4">
          <TextField
            label="Email"
            icon="mail-outline"
            placeholder="you@example.com"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            {...buddy.field("email")}
          />
          {error ? <Notice text={error} /> : null}
          <Button
            label="Send Verification Code"
            icon="mail-unread-outline"
            onPress={onSend}
            loading={busy}
            disabled={!isValidEmail(email)}
          />
        </Card>
        <View className="items-center">
          <LinkButton tone="muted" label="Back to Log In" onPress={() => router.back()} />
        </View>
      </View>
    </Screen>
  );
}
