// Form pieces shared by onboarding and Edit goal: a compact choice, a labelled question and
// a half-band stepper for last scores.
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";

import { IconButton } from "@/components/ui";
import { cn } from "@/lib/utils";

/** A compact option (band chip, test type, yes/no): grey, blue when chosen. */
export function Choice({
  label,
  selected,
  onPress,
  role = "radio",
  center = false,
  a11yLabel,
}: {
  label: string;
  /** What a screen reader says, when the label alone is ambiguous ("Speaking: Weak"). */
  a11yLabel?: string;
  selected: boolean;
  onPress: () => void;
  role?: "radio" | "checkbox";
  center?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={{ checked: selected }}
      accessibilityLabel={a11yLabel ?? label}
      className={cn(
        "h-[52px] flex-row items-center gap-2.5 rounded-option border-2 px-3.5 active:opacity-80",
        // Centred chips share a row equally. Grid cells stack in a column, where flex-1
        // would squash the option's height, so those keep their own height.
        center && "flex-1 justify-center px-1.5",
        selected ? "border-brand bg-brand-soft" : "border-transparent bg-field",
      )}
    >
      {center ? null : role === "checkbox" ? (
        <View className={cn("h-5 w-5 items-center justify-center rounded-md border-2", selected ? "border-brand bg-brand" : "border-muted")}>
          {selected ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
        </View>
      ) : (
        <View className={cn("h-5 w-5 rounded-full", selected ? "border-[6px] border-brand" : "border-2 border-muted")} />
      )}
      <Text className={cn("shrink text-[15px] leading-tight text-ink", center && "text-center", selected ? "font-semibold" : "font-medium")} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Question({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <View className="gap-2.5">
      <Text className="font-semibold text-heading text-ink">{label}</Text>
      {children}
      {hint ? <Text className="font-regular text-xs text-muted">{hint}</Text> : null}
    </View>
  );
}

/** "Listening  [–] 6.5 [+]": one skill's last score, in half bands. */
export function BandStepper({
  label,
  value,
  onStep,
  lowerLabel,
  raiseLabel,
}: {
  label: string;
  value: number | undefined;
  onStep: (dir: 1 | -1) => void;
  lowerLabel: string;
  raiseLabel: string;
}) {
  return (
    <View className="h-[52px] flex-row items-center gap-2 rounded-option bg-field pl-4 pr-1.5">
      <Text className="flex-1 font-medium text-[15px] text-ink">{label}</Text>
      <IconButton icon="remove" label={lowerLabel} onPress={() => onStep(-1)} />
      <Text className="w-10 text-center font-bold text-[17px] text-ink" accessibilityLiveRegion="polite">
        {value === undefined ? "–" : value.toFixed(1)}
      </Text>
      <IconButton icon="add" label={raiseLabel} onPress={() => onStep(1)} />
    </View>
  );
}
