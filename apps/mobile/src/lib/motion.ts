// Shared motion and haptics (PREMIUM_PLAN.md 1.4). One spring for presses, one for sheets
// and pop-ins, and a few named haptics, so the whole app feels the same. Everything here
// respects Reduce Motion, and haptics are skipped on web.
import * as Haptics from "expo-haptics";
import { Platform } from "react-native";
import { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";

export const springs = {
  /** Buttons and tiles: a quick, firm squeeze. */
  press: { damping: 18, stiffness: 420, mass: 0.6 },
  /** Sheets, cards and things that pop in: softer, with a little overshoot. */
  sheet: { damping: 16, stiffness: 180 },
} as const;

const native = Platform.OS !== "web";
const safe = (p: Promise<void>) => void p.catch(() => undefined);

export const haptic = {
  /** A light tick: starting or sending a held recording, moving to the next question. */
  tap: () => {
    if (native) safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  },
  /** Correct answer, task done, band up. */
  success: () => {
    if (native) safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
  },
  /** A wrong answer: a soft warning, never an error buzz. */
  warning: () => {
    if (native) safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
  },
  /** Right or wrong in one call. */
  result: (correct: boolean) => (correct ? haptic.success() : haptic.warning()),
};

/** Scale-on-press for a Pressable: spread `handlers` on it and put `style` on an
 * Animated.View around it. Does nothing when Reduce Motion is on. */
export function usePressScale(to = 0.97) {
  const reduce = useReducedMotion();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return {
    style,
    handlers: {
      onPressIn: () => {
        if (!reduce) scale.set(withSpring(to, springs.press));
      },
      onPressOut: () => {
        if (!reduce) scale.set(withSpring(1, springs.press));
      },
    },
  };
}
