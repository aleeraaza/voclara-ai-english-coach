// Accessibility helpers. TalkBack and VoiceOver turn press-and-hold into a double tap, so
// controls that need holding switch to tap-to-start, tap-to-stop while a screen reader is on.
import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

export function useScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((v) => alive && setOn(v));
    const sub = AccessibilityInfo.addEventListener("screenReaderChanged", setOn);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return on;
}

/** Grows a small control's touch area to Android's 48 dp minimum without changing its look. */
export function hitSlopFor(size: number): number {
  return Math.max(0, Math.ceil((48 - size) / 2));
}
