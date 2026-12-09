// Screen A2: Login
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { useFormMascot } from "@/components/useFormMascot";
import { Button, Divider, GoogleButton, LinkButton, Notice, PageTitle, Screen, type FieldRef, TextField, TopBar } from "@/components/ui";
import { authErrorMessage, isValidEmail, signInWithGoogle } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";

export default function Login() {
  const setPending = useAuthStore((s) => s.setPending);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"password" | "google" | null>(null);

  const canSubmit = isValidEmail(email) && password.length > 0;
  const passwordRef = useRef<FieldRef>(null);
  const buddy = useFormMascot({ email, password }, { secret: ["password"], error, busy: busy !== null, done: canSubmit });

  async function onLogin() {
    setError(null);
    setBusy("password");
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(null);
    if (!err) return; // the root layout moves on once the session arrives
    if (/email not confirmed/i.test(err.message)) {
      await supabase.auth.resend({ type: "signup", email: email.trim() });
      setPending(email.trim(), "signup");
      router.push("/verify-otp");
      return;
    }
    setError(authErrorMessage(err));
  }

  async function onGoogle() {
    setError(null);
    setBusy("google");
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen tone="paper" width="auth">
      <TopBar onBack={() => router.back()} />
      <View className="flex-1 justify-center gap-6 py-4">
        <View className="items-center gap-3">
          <Mascot mood={buddy.mood} look={buddy.look} size={64} />
          <PageTitle center title="Welcome back" subtitle="Log in to continue your IELTS streak." />
        </View>

        <View className="gap-4">
          <GoogleButton onPress={onGoogle} loading={busy === "google"} />
          <Divider label="or with email" />
          <TextField
            label="Email"
            icon="mail-outline"
            placeholder="you@example.com"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            {...buddy.field("email")}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <TextField
            label="Password"
            icon="lock-closed-outline"
            placeholder="Your password"
            value={password}
            onChangeText={setPassword}
            secure
            autoComplete="current-password"
            textContentType="password"
            {...buddy.field("password")}
            onReveal={buddy.onPeek}
            ref={passwordRef}
            returnKeyType="go"
            onSubmitEditing={() => canSubmit && void onLogin()}
          />
          <View className="self-end">
            <LinkButton label="Forgot password?" onPress={() => router.push("/forgot-password")} />
          </View>
          {error ? <Notice text={error} /> : null}
          <Button
            label="Log in"
            icon="log-in-outline"
            onPress={onLogin}
            loading={busy === "password"}
            disabled={!canSubmit || busy !== null}
          />
        </View>

        <View className="flex-row items-center justify-center gap-1">
          <Text className="font-regular text-base text-muted">New here?</Text>
          <LinkButton label="Create an account" onPress={() => router.replace("/register")} />
        </View>
      </View>
    </Screen>
  );
}
