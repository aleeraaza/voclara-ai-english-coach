// The mascot "talking": a speech bubble whose text types out while the mascot's mouth
// moves (the pattern Duolingo uses for its character). Hidden remainder text keeps the
// bubble at its final size, so nothing jumps while it types. Screen readers get the
// whole line at once, and reduce-motion shows it instantly.
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { cn } from "@/lib/utils";

import { Mascot, type MascotLook, type MascotMood } from "./Mascot";

const MS_PER_CHAR = 22;

/** Characters of `text` revealed so far; restarts when the text changes. */
export function useTypewriter(text: string): number {
  const reduced = useReducedMotion();
  // Progress is stored with the text it belongs to, so new text starts at 0 during
  // render instead of needing a reset inside the effect.
  const [progress, setProgress] = useState({ text, n: 0 });
  useEffect(() => {
    if (reduced) return;
    const timer = setInterval(() => {
      setProgress((p) => {
        const n = p.text === text ? p.n : 0;
        if (n >= text.length) {
          clearInterval(timer);
          return p;
        }
        return { text, n: n + 1 };
      });
    }, MS_PER_CHAR);
    return () => clearInterval(timer);
  }, [text, reduced]);
  if (reduced) return text.length;
  return progress.text === text ? progress.n : 0;
}

export function MascotSay({
  text,
  mood = "wave",
  size = 52,
  look,
  glow = false,
  tone = "card",
  textClassName,
  compact = false,
}: {
  text: string;
  mood?: MascotMood;
  size?: number;
  look?: MascotLook;
  glow?: boolean;
  /** "card" on light surfaces; "dark" on charcoal hero tiles. */
  tone?: "card" | "dark";
  textClassName?: string;
  /** A one-line tip row (small mascot, small text) for screens that need the space. */
  compact?: boolean;
}) {
  const shown = useTypewriter(text);
  const talking = shown < text.length;
  return (
    <View className={cn("flex-row gap-2", compact ? "items-center" : "items-end")}>
      <Mascot mood={mood} size={compact ? 36 : size} look={look} talking={talking} glow={glow} />
      <View
        accessible
        accessibilityLabel={text}
        accessibilityLiveRegion="polite"
        className={cn(
          compact ? "flex-1 rounded-card border-2 px-3 py-2" : "mb-3 flex-1 rounded-card rounded-bl-md border-2 px-4 py-3",
          tone === "dark" ? "border-white/15 bg-white/10" : "border-line bg-card",
        )}
      >
        <Text className={cn(compact ? "font-semibold text-sm" : "font-bold text-lg", tone === "dark" ? "text-white" : "text-ink", textClassName)}>
          {text.slice(0, shown)}
          <Text style={{ opacity: 0 }}>{text.slice(shown)}</Text>
        </Text>
      </View>
    </View>
  );
}
