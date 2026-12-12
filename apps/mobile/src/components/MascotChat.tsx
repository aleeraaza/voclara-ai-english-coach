// Speaking as a chat: the mascot asks a question out loud while its words appear one by
// one in a bubble (paced to the device voice), and the student's answers show as bubbles
// on the right. Used by the quick check and the Speaking test.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { getSpoken, subscribeSpoken } from "@/features/exam/speech";
import { useAppTheme } from "@/theme/useAppTheme";

import { Mascot } from "./Mascot";

/** About the pace of the device voice at rate 0.95 (roughly 170 words a minute). */
const MS_PER_WORD = 330;

/**
 * How many words of `text` to show. While the device voice reads this text, it follows the
 * voice word by word; before the voice starts it shows none. Text that isn't being read
 * aloud (or a voice that doesn't report words) is revealed on a timer. Never goes back,
 * so "Hear it again" doesn't hide words already shown.
 */
export function useWordReveal(text: string, msPerWord = MS_PER_WORD): number {
  const reduced = useReducedMotion();
  const voice = useSyncExternalStore(subscribeSpoken, getSpoken);
  const total = text.split(/\s+/).filter(Boolean).length;
  // Re-render every 100 ms while words are still to come (drives the timer fallback).
  const [now, setNow] = useState(() => Date.now());
  const [mountedAt] = useState(() => ({ text, at: Date.now() }));
  // The most words shown so far for this text (React allows this "remember from the last
  // render" state to be set during render).
  const [best, setBest] = useState({ text, n: 0 });

  let n: number;
  if (reduced || !text) n = total;
  else if (voice.text === text) {
    if (voice.done) n = total;
    else if (voice.tracked) n = voice.words;
    else if (voice.startedAt) n = Math.floor((now - voice.startedAt) / (voice.msPerWord ?? msPerWord)) + 1;
    else n = 0;
  } else {
    const start = mountedAt.text === text ? mountedAt.at : now;
    n = Math.floor((now - start) / msPerWord) + 1;
  }
  n = Math.min(total, n);
  if (best.text === text) n = Math.max(n, best.n);
  if (best.text !== text || best.n !== n) setBest({ text, n });

  const finished = n >= total;
  useEffect(() => {
    if (finished) return;
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, [finished]);
  return n;
}

export function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;
}

/** The mascot's question. `typing`: reveal the words one by one (the question being asked now). */
export function MascotBubble({ text, typing = false, talking = false }: { text: string; typing?: boolean; talking?: boolean }) {
  const shown = useWordReveal(typing ? text : "");
  const words = text.split(/\s+/).filter(Boolean);
  // Only the words already spoken are rendered, so nothing ahead of the voice can show.
  const visible = typing ? words.slice(0, shown).join(" ") : text;
  return (
    <View className="flex-row items-start gap-2 pr-10">
      <View className="h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-brand-soft">
        <Mascot mood="listen" size={26} talking={talking} still={!talking} />
      </View>
      <View className="flex-shrink rounded-2xl rounded-tl-md bg-field px-3.5 py-2.5" accessible accessibilityLabel={text}>
        {visible ? (
          <Text className="font-medium text-[15px] leading-[22px] text-ink">{visible}</Text>
        ) : (
          <View className="h-[22px] flex-row items-center gap-1" aria-hidden>
            <View className="h-1.5 w-1.5 rounded-full bg-muted" />
            <View className="h-1.5 w-1.5 rounded-full bg-muted/70" />
            <View className="h-1.5 w-1.5 rounded-full bg-muted/40" />
          </View>
        )}
      </View>
    </View>
  );
}

/** A finished answer, on the right. */
export function AnswerBubble({ seconds }: { seconds: number }) {
  const { colors } = useAppTheme();
  return (
    <View className="flex-row items-center gap-1.5 self-end rounded-2xl rounded-tr-md bg-brand-soft px-3.5 py-2.5">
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
