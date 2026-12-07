// Pieces shared by the account screens: the 6-digit code boxes (verify, save progress)
// and the password strength bars (register, save progress).
import { type ComponentRef, useRef } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { passwordChecks } from "@/lib/auth";

export const CODE_LENGTH = 6;

export function StrengthBars({ password }: { password: string }) {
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

/** Six boxes over one real input, so paste and SMS/email autofill work. */
export function CodeInput({ code, onChange }: { code: string; onChange: (code: string) => void }) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  return (
    <View className="gap-2">
      <Text className="font-bold text-xs uppercase tracking-wider text-muted">6-digit code</Text>
      <Pressable onPress={() => inputRef.current?.focus()} accessibilityLabel="Enter the 6-digit code" className="flex-row gap-2">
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
      <TextInput
        ref={inputRef}
        value={code}
        onChangeText={(t) => onChange(t.replace(/\D/g, "").slice(0, CODE_LENGTH))}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={CODE_LENGTH}
        autoFocus
        accessibilityLabel="6-digit code"
        className="absolute h-px w-px opacity-0"
      />
    </View>
  );
}
