// Screen A6: Set New Password (after a verified reset code)
import { useRef, useState } from "react";
import { View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { Button, CheckItem, Notice, PageTitle, Screen, type FieldRef, TextField, TopBar } from "@/components/ui";
import { useFormMascot } from "@/components/useFormMascot";
import { authErrorMessage, passwordChecks } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";

export default function NewPassword() {
  const setRecovering = useAuthStore((s) => s.setRecovering);
  const setPending = useAuthStore((s) => s.setPending);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const checks = passwordChecks(password, confirm);
  const valid = checks.length && checks.number && checks.letter && checks.match;
  const confirmRef = useRef<FieldRef>(null);
  const buddy = useFormMascot({ password, confirm }, { secret: ["password", "confirm"], error, busy, done: valid });

  async function onUpdate() {
    setError(null);
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) {
      setError(authErrorMessage(err));
      return;
    }
    setPending(null, null);
    setRecovering(false); // the root layout now opens Home (or onboarding)
  }

  async function onCancel() {
    setRecovering(false);
    await supabase.auth.signOut();
  }

  return (
    <Screen tone="paper" width="auth">
      <TopBar onBack={onCancel} />
      <View className="flex-1 justify-center gap-6 py-4">
        <View className="items-center gap-3">
          <Mascot mood={buddy.mood} look={buddy.look} size={64} />
          <PageTitle center title="Set a new password" subtitle="Choose a strong password with at least 8 characters." />
        </View>
        <View className="gap-4">
          <TextField
            label="New password"
            icon="lock-closed-outline"
            placeholder="8+ characters, 1 number"
            value={password}
            onChangeText={setPassword}
            secure
            autoComplete="new-password"
            textContentType="newPassword"
            {...buddy.field("password")}
            onReveal={buddy.onPeek}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => confirmRef.current?.focus()}
          />
          <TextField
            label="Confirm new password"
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
              if (valid && !busy) void onUpdate();
            }}
          />
          <View className="gap-2 rounded-field bg-field p-4">
            <CheckItem ok={checks.length} label="At least 8 characters" />
            <CheckItem ok={checks.number && checks.letter} label="Letters and at least 1 number" />
            <CheckItem ok={checks.match} label="Passwords match" />
          </View>
          {error ? <Notice text={error} /> : null}
          <Button variant="primary" label="Update password" onPress={onUpdate} loading={busy} disabled={!valid} />
        </View>
      </View>
    </Screen>
  );
}
