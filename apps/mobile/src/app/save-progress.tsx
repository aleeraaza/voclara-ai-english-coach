// "Save your progress": a guest (anonymous user from "Get Started") adds Google or an
// email + password to the SAME account, so their band estimate, plan and streak stay.
// Shown once on its own (after the band-check result or the first finished session, see
// lib/savePrompt.ts), from the Home row, and before AI grading.
// Email: the address gets a 6-digit code (Supabase "email change"); the password is set
// after the code, because Supabase only allows it once the email is verified.
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Text, View } from "react-native";

import { CODE_LENGTH, CodeInput, StrengthBars } from "@/components/authParts";
import { Mascot } from "@/components/Mascot";
import {
  Button,
  type FieldRef,
  GoogleButton,
  AgreeNote,
  LinkButton,
  Notice,
  PageTitle,
  Screen,
  TextField,
  TopBar,
} from "@/components/ui";
import { useFormMascot } from "@/components/useFormMascot";
import {
  confirmSaveCode,
  EXISTING_ACCOUNT_MESSAGE,
  GOOGLE_TAKEN_MESSAGE,
  isValidEmail,
  passwordChecks,
  saveProgressErrorMessage,
  saveProgressWithEmail,
  saveProgressWithGoogle,
} from "@/lib/auth";
import { confirmAsync } from "@/lib/confirm";
import { useUpdateProfile } from "@/lib/profile";
import { isReferralCode, setPendingReferral } from "@/lib/referral";
import { supabase } from "@/lib/supabase";

export default function SaveProgress() {
  const updateProfile = useUpdateProfile();
  // choose: Google or "Continue with email" (two big buttons, like Duolingo); form: the email
  // fields; code: the 6-digit code.
  const [phase, setPhase] = useState<"choose" | "form" | "code">("choose");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [friendCode, setFriendCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState<"form" | "google" | "code" | null>(null);
  const emailRef = useRef<FieldRef>(null);
  const passwordRef = useRef<FieldRef>(null);

  // No "confirm password" field: the password field has a show/hide toggle instead.
  const checks = passwordChecks(password, password);
  const canSubmit =
    name.trim().length > 0 && isValidEmail(email) && checks.length && checks.number && checks.letter;
  const buddy = useFormMascot(
    { name, email, password },
    { secret: ["password"], error, busy: busy !== null, done: canSubmit },
  );
  const taken = error === EXISTING_ACCOUNT_MESSAGE || error === GOOGLE_TAKEN_MESSAGE;

  const later = () => (router.canGoBack() ? router.back() : router.replace("/home"));

  async function run(kind: "form" | "google" | "code", task: () => Promise<void>) {
    setError(null);
    setInfo(null);
    setBusy(kind);
    try {
      await task();
    } catch (err) {
      setError(saveProgressErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  const onSendCode = () =>
    run("form", async () => {
      await saveProgressWithEmail(email.trim());
      await setPendingReferral(friendCode);
      setCode("");
      setPhase("code");
    });

  const onVerify = () =>
    run("code", async () => {
      await confirmSaveCode(email.trim(), code, password);
      // The account is no longer a guest one; the name goes on the profile row.
      await updateProfile.mutateAsync({ full_name: name.trim() }).catch(() => undefined);
      router.replace("/home");
    });

  const onResend = () =>
    run("code", async () => {
      await saveProgressWithEmail(email.trim());
      setInfo("New code sent.");
    });

  const onGoogle = () =>
    run("google", async () => {
      await saveProgressWithGoogle();
    });

  // The email or Google account already has its own account: log in to that one instead.
  async function onLogInInstead() {
    const ok = await confirmAsync(
      "Log in to your account?",
      "Your guest band estimate stays here and won't move to your existing account.",
    );
    if (!ok) return;
    await supabase.auth.signOut();
    router.replace("/login");
  }

  if (phase === "code") {
    return (
      <Screen tone="paper" width="auth">
        <TopBar onBack={() => setPhase("form")} />
        <View className="flex-1 justify-center gap-6 py-4">
          <View className="items-center gap-3">
            <Mascot mood={error ? "oops" : busy ? "think" : "curious"} size={64} />
            <PageTitle
              center
              title="Enter your 6-digit code"
              subtitle={
                <>
                  We sent it to <Text className="font-bold text-ink">{email.trim()}</Text>
                </>
              }
            />
          </View>
          <View className="gap-5">
            <CodeInput code={code} onChange={setCode} />
            <View className="flex-row items-center justify-between">
              <LinkButton label="Resend code" onPress={() => void onResend()} />
              <LinkButton label="Change email" onPress={() => setPhase("form")} />
            </View>
            {error ? <Notice text={error} /> : null}
            {info && !error ? <Notice text={info} tone="success" /> : null}
            <Button
              variant="primary"
              label="Save my progress"
              icon="checkmark-circle-outline"
              onPress={() => void onVerify()}
              loading={busy === "code"}
              disabled={code.length !== CODE_LENGTH || busy !== null}
            />
          </View>
        </View>
      </Screen>
    );
  }

  const header = (
    <View className="items-center gap-3">
      <Mascot mood={phase === "choose" ? "wave" : buddy.mood} look={phase === "choose" ? undefined : buddy.look} size={64} />
      <PageTitle center title="Save your progress" subtitle="Keep your band estimate, study plan and streak. It's free." />
    </View>
  );
  const takenNotice = (
    <>
      {error ? <Notice text={error} /> : null}
      {taken ? (
        <View className="items-center">
          <LinkButton label="Log in instead" onPress={() => void onLogInInstead()} />
        </View>
      ) : null}
    </>
  );

  if (phase === "choose") {
    return (
      <Screen tone="paper" width="auth">
        <TopBar onBack={later} />
        <View className="flex-1 justify-center gap-6 py-4">
          {header}
          <View className="gap-3">
            <GoogleButton onPress={() => void onGoogle()} loading={busy === "google"} />
            <Button variant="outline" icon="mail-outline" label="Continue with email" onPress={() => setPhase("form")} />
            {takenNotice}
          </View>
          <View className="items-center">
            <LinkButton label="Later" tone="muted" onPress={later} />
          </View>
          <AgreeNote />
        </View>
      </Screen>
    );
  }

  return (
    <Screen tone="paper" width="auth">
      <TopBar onBack={() => setPhase("choose")} />
      <View className="gap-6 pb-2 pt-2">
        {header}
        <View className="gap-4">
          <TextField
            label="Full name"
            icon="person-outline"
            placeholder="Your full name"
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
              returnKeyType="done"
              onSubmitEditing={() => {
                if (canSubmit && busy === null) void onSendCode();
              }}
            />
            <StrengthBars password={password} />
          </View>
          <TextField
            label="Friend's code (optional)"
            icon="gift-outline"
            placeholder="You both get a free speaking check"
            value={friendCode}
            onChangeText={setFriendCode}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={12}
            error={friendCode.trim() && !isReferralCode(friendCode) ? "Codes are 8 letters or numbers." : null}
          />
          {takenNotice}
          <Button
            variant="primary"
            label="Send my code"
            onPress={() => void onSendCode()}
            loading={busy === "form"}
            disabled={!canSubmit || busy !== null}
          />
        </View>
        <AgreeNote />
      </View>
    </Screen>
  );
}
