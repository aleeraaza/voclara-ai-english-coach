// Screen A3: Sign Up / Register
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Text, View } from "react-native";

import {
  Button,
  Card,
  Divider,
  GoogleButton,
  LegalNote,
  LinkButton,
  Notice,
  PageTitle,
  Screen,
  type FieldRef,
  TextField,
  TopBar,
} from "@/components/ui";
import { Mascot } from "@/components/Mascot";
import { useFormMascot } from "@/components/useFormMascot";
import { authErrorMessage, EXISTING_ACCOUNT_MESSAGE, isExistingAccount, isValidEmail, passwordChecks, signInWithGoogle } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";

function StrengthBars({ password }: { password: string }) {
  const c = passwordChecks(password, password);
  const score = [c.length, c.number, c.letter && password.length >= 12].filter(Boolean).length;
  const fill = score === 3 ? "bg-success" : score === 2 ? "bg-orange" : "bg-danger";
  return (
    <View className="flex-row gap-1.5" accessibilityLabel={`Password strength ${score} of 3`}>
      {[0, 1, 2].map((i) => (
        <View key={i} className={`h-1.5 flex-1 rounded-full ${i < score ? fill : "bg-field"}`} />
      ))}
    </View>
  );
}

export default function Register() {
  const setPending = useAuthStore((s) => s.setPending);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"form" | "google" | null>(null);
  // "Next" on the keyboard moves down the form; "Done" on the last field submits.
  const emailRef = useRef<FieldRef>(null);
  const passwordRef = useRef<FieldRef>(null);
  const confirmRef = useRef<FieldRef>(null);

  const checks = passwordChecks(password, confirm);
  const canSubmit =
    name.trim().length > 0 && isValidEmail(email) && checks.length && checks.number && checks.letter && checks.match;
  const mismatch = confirm.length > 0 && !checks.match;
  const buddy = useFormMascot(
    { name, email, password, confirm },
    { secret: ["password", "confirm"], error: error ?? (mismatch ? "mismatch" : null), busy: busy !== null, done: canSubmit },
  );

  async function onCreate() {
    setError(null);
    setBusy("form");
    const { data, error: err } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim() } },
    });
    setBusy(null);
    if (err) {
      setError(authErrorMessage(err));
      return;
    }
    // Supabase sends no email in this case, so don't wait on the code screen.
    if (isExistingAccount(data.user)) {
      setError(EXISTING_ACCOUNT_MESSAGE);
      return;
    }
    // With email confirmation on, there is no session until the 6-digit code is entered.
    if (!data.session) {
      setPending(email.trim(), "signup");
      router.push("/verify-otp");
    }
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
    <Screen width="auth">
      <TopBar onBack={() => router.back()} />
      <View className="gap-6 pb-2 pt-2">
        <View className="items-center gap-3">
          <Mascot mood={buddy.mood} look={buddy.look} size={64} />
          <PageTitle center title="Create Your Account" subtitle="Start with a free 15-minute IELTS band check." />
        </View>

        <Card className="gap-4">
          <GoogleButton onPress={onGoogle} loading={busy === "google"} />
          <Divider label="or with email" />
          <TextField
            label="Full name"
            icon="person-outline"
            placeholder="e.g. Ayesha Khan"
            value={name}
            onChangeText={setName}
            autoComplete="name"
            textContentType="name"
            {...buddy.field("name")}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => emailRef.current?.focus()}
          />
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
            ref={emailRef}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <View className="gap-2">
            <TextField
              label="Password"
              icon="lock-closed-outline"
              placeholder="8+ characters, 1 number"
              value={password}
              onChangeText={setPassword}
              secure
              autoComplete="new-password"
              textContentType="newPassword"
              {...buddy.field("password")}
              onReveal={buddy.onPeek}
              ref={passwordRef}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => confirmRef.current?.focus()}
            />
            <StrengthBars password={password} />
          </View>
          <TextField
            label="Confirm password"
            icon="lock-closed-outline"
            placeholder="Type it again"
            value={confirm}
            onChangeText={setConfirm}
            secure
            autoComplete="new-password"
            {...buddy.field("confirm")}
            onReveal={buddy.onPeek}
            ref={confirmRef}
            returnKeyType="done"
            onSubmitEditing={() => {
              if (canSubmit && busy === null) void onCreate();
            }}
            error={mismatch ? "Passwords don't match." : null}
          />
          {error ? <Notice text={error} /> : null}
          <Button
            variant="lime"
            label="Create Account"
            onPress={onCreate}
            loading={busy === "form"}
            disabled={!canSubmit || busy !== null}
          />
        </Card>

        <View className="flex-row items-center justify-center gap-1">
          <Text className="font-regular text-base text-muted">Already have an account?</Text>
          <LinkButton label="Log In" onPress={() => router.replace("/login")} />
        </View>
        <LegalNote text="IELTS-style practice. By continuing you agree to our Terms and Privacy Policy." />
      </View>
    </Screen>
  );
}
