// Screen A5: OTP Verification (sign-up confirmation and password reset)
import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, router } from "expo-router";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { Button, Card, Emblem, LinkButton, Notice, PageTitle, Screen, TopBar } from "@/components/ui";
import { authErrorMessage } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";
import { useAppTheme } from "@/theme/useAppTheme";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;

export default function VerifyOtp() {
  const email = useAuthStore((s) => s.pendingEmail);
  const purpose = useAuthStore((s) => s.pendingPurpose);
  const setRecovering = useAuthStore((s) => s.setRecovering);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const { colors } = useAppTheme();

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft]);

  if (!email || !purpose) return <Redirect href="/login" />;

  async function onVerify() {
    if (!email || !purpose) return;
    setError(null);
    setBusy(true);
    // Set before the session arrives so the app opens "Set New Password", not Home.
    if (purpose === "recovery") setRecovering(true);
    const { error: err } = await supabase.auth.verifyOtp({ email, token: code, type: purpose });
    setBusy(false);
    if (err) {
      if (purpose === "recovery") setRecovering(false);
      setError(authErrorMessage(err));
    }
  }

  async function onResend() {
    if (!email || !purpose) return;
    setError(null);
    const { error: err } =
      purpose === "signup"
        ? await supabase.auth.resend({ type: "signup", email })
        : await supabase.auth.resetPasswordForEmail(email);
    if (err) setError(authErrorMessage(err));
    else setInfo("New code sent.");
    setSecondsLeft(RESEND_SECONDS);
  }

  const timer = `0:${String(secondsLeft).padStart(2, "0")}`;

  return (
    <Screen width="auth">
      <TopBar onBack={() => router.back()} />
      <View className="flex-1 justify-center gap-6 py-4">
        <View className="items-center gap-3">
          <Emblem icon="mail-open-outline" />
          <PageTitle
            center
            title="Enter your 6-digit code"
            subtitle={
              <>
                We sent a verification code to <Text className="font-bold text-ink">{email}</Text>
              </>
            }
          />
        </View>

        <Card className="gap-5">
          <View className="gap-2">
            <Text className="font-bold text-xs uppercase tracking-wider text-muted">6-digit code</Text>
            <Pressable
              onPress={() => inputRef.current?.focus()}
              accessibilityLabel="Enter the 6-digit code"
              className="flex-row gap-2"
            >
              {Array.from({ length: CODE_LENGTH }, (_, i) => {
                const filled = i < code.length;
                const active = i === code.length;
                return (
                  <View
                    key={i}
                    className={`h-14 flex-1 items-center justify-center rounded-field border-2 ${
                      active ? "border-ink bg-card" : filled ? "border-lime bg-field" : "border-line bg-field"
                    }`}
                  >
                    <Text className="font-bold text-2xl text-ink">{code[i] ?? ""}</Text>
                  </View>
                );
              })}
            </Pressable>
          </View>
          {/* One real input behind the boxes, so paste and SMS/email autofill work. */}
          <TextInput
            ref={inputRef}
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, CODE_LENGTH))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={CODE_LENGTH}
            autoFocus
            accessibilityLabel="6-digit code"
            className="absolute h-px w-px opacity-0"
          />

          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-1.5">
              <Ionicons name="time-outline" size={18} color={colors.muted} />
              {secondsLeft > 0 ? (
                <Text className="font-regular text-sm text-muted">Resend code in {timer}</Text>
              ) : (
                <LinkButton label="Resend code" onPress={onResend} />
              )}
            </View>
            <LinkButton label="Change email" onPress={() => router.back()} />
          </View>

          {error ? <Notice text={error} /> : null}
          {info && !error ? <Notice text={info} tone="success" /> : null}
          <Button
            variant="lime"
            label="Verify & Continue"
            icon="checkmark-circle-outline"
            onPress={onVerify}
            loading={busy}
            disabled={code.length !== CODE_LENGTH}
          />
        </Card>

        <View className="flex-row items-center justify-center gap-2">
          <Ionicons name="lock-closed-outline" size={16} color={colors.muted} />
          <Text className="font-regular text-sm text-muted">Codes expire after a few minutes.</Text>
        </View>
      </View>
    </Screen>
  );
}
