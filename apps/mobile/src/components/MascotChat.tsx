// Speaking as a chat: the mascot asks a question out loud while its words appear one by
// one in a bubble (paced to the device voice), and the student's answers show as bubbles
// on the right. Used by the quick check and the Speaking test.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { useAppTheme } from "@/theme/useAppTheme";

import { Mascot } from "./Mascot";

/** About the pace of the device voice at rate 0.95 (roughly 170 words a minute). */
const MS_PER_WORD = 330;

/** How many words of `text` are shown; restarts when the text changes. */
export function useWordReveal(text: string, msPerWord = MS_PER_WORD): number {
  const reduced = useReducedMotion();
  const total = text.split(/\s+/).filter(Boolean).length;
  // Progress is stored with its text, so new text starts at 0 during render.
  const [progress, setProgress] = useState({ text, n: 0 });
  useEffect(() => {
    if (reduced) return;
    const timer = setInterval(() => {
      setProgress((p) => {
        const n = p.text === text ? p.n : 0;
        if (n >= total) {
          clearInterval(timer);
          return p;
        }
        return { text, n: n + 1 };
      });
    }, msPerWord);
    return () => clearInterval(timer);
  }, [text, total, msPerWord, reduced]);
  if (reduced) return total;
  return progress.text === text ? progress.n : 0;
}

export function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;
}

/** The mascot's question. `typing`: reveal the words one by one (the question being asked now). */
export function MascotBubble({ text, typing = false, talking = false }: { text: string; typing?: boolean; talking?: boolean }) {
  const shown = useWordReveal(typing ? text : "");
  const words = text.split(/\s+/).filter(Boolean);
  const visible = typing ? words.slice(0, shown).join(" ") : text;
  const hidden = typing ? words.slice(shown).join(" ") : "";
  return (
    <View className="flex-row items-start gap-2 pr-10">
      <View className="h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-lime/20">
        <Mascot mood="listen" size={26} talking={talking} still={!talking} />
      </View>
      {/* The hidden rest keeps the bubble at its final size, so nothing jumps while it types. */}
      <View className="flex-1 rounded-2xl rounded-tl-md bg-field px-3.5 py-2.5" accessible accessibilityLabel={text}>
        <Text className="font-medium text-[15px] leading-[22px] text-ink">
          {visible}
          {hidden ? <Text style={{ opacity: 0 }}> {hidden}</Text> : null}
        </Text>
      </View>
    </View>
  );
}

/** A finished answer, on the right. */
export function AnswerBubble({ seconds }: { seconds: number }) {
  const { colors } = useAppTheme();
  return (
    <View className="flex-row items-center gap-1.5 self-end rounded-2xl rounded-tr-md bg-lime/25 px-3.5 py-2.5">
      <Ionicons name="checkmark" size={15} color={colors.ink} />
      <Text className="font-semibold text-sm text-ink">Answer recorded · {clock(seconds)}</Text>
    </View>
  );
}

/** The answer being recorded now: red dot, timer and a simple live level meter. */
export function RecordingBubble({ seconds, level }: { seconds: number; level: number }) {
  const norm = Math.max(0, Math.min(1, (level + 60) / 60));
  return (
    <View
      className="w-64 flex-row items-center gap-2.5 self-end rounded-2xl rounded-tr-md bg-field px-3.5 py-2.5"
      accessibilityLiveRegion="polite"
      accessibilityLabel={`Recording, ${clock(seconds)}`}
    >
      <View className="h-2 w-2 rounded-full bg-danger" />
      <Text className="font-semibold text-sm text-ink">{clock(seconds)}</Text>
      <View className="h-6 flex-1 flex-row items-center gap-[3px]" aria-hidden>
        {Array.from({ length: 22 }, (_, i) => {
          const shape = 0.45 + (((i * 7) % 5) / 10) * 1.1;
          return <View key={i} className="w-[2px] rounded-full bg-ink/70" style={{ height: Math.max(3, 22 * norm * shape) }} />;
        })}
      </View>
    </View>
  );
}
