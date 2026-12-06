// Drives the mascot from a form, like the animated login characters on many apps:
// its eyes follow the text as you type, it hides its eyes while you type a password
// (and peeks when you show it), it looks puzzled at an error and thinks while waiting.
import { useState } from "react";

import type { MascotLook, MascotMood } from "./Mascot";

export function useFormMascot<K extends string>(
  values: Record<K, string>,
  { secret = [], error, busy, done }: { secret?: NoInfer<K>[]; error?: string | null; busy?: boolean; done?: boolean },
) {
  const [focused, setFocused] = useState<K | null>(null);
  const [peeking, setPeeking] = useState(false);

  let mood: MascotMood = "wave";
  let look: MascotLook | undefined;
  if (busy) mood = "think";
  else if (focused && secret.includes(focused)) mood = peeking ? "peek" : "shy";
  else if (focused) {
    mood = "curious";
    // Eyes travel left to right with the text, looking down at the field.
    look = { x: -0.8 + Math.min(values[focused].length, 28) * (1.6 / 28), y: 0.8 };
  } else if (error) mood = "oops";
  else if (done) mood = "celebrate";

  /** Spread onto a TextField: `{...field("email")}`. */
  const field = (key: K) => ({
    onFocus: () => setFocused(key),
    // Focus can move straight to the next field before this blur arrives.
    onBlur: () => setFocused((f) => (f === key ? null : f)),
  });

  return { mood, look, field, onPeek: setPeeking };
}
