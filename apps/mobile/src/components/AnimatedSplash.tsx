// The launch screen after the native splash: the same plain background (white, or near-black
// in dark mode) with the "Nine Bands." wordmark, which settles in and then fades away once the
// app is ready. No mascot here (redesign v3). It stays at least MIN_MS so it never flickers.
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { APP_NAME, TAGLINE } from "@/lib/brand";
import { useAppTheme } from "@/theme/useAppTheme";

const MIN_MS = 1300;

export function AnimatedSplash({ ready, onShown }: { ready: boolean; onShown?: () => void }) {
  const reduced = useReducedMotion();
  const [minDone, setMinDone] = useState(false);
  const [gone, setGone] = useState(false);
  const { scheme, colors } = useAppTheme();
  const pop = useSharedValue(reduced ? 1 : 0.92);
  const words = useSharedValue(reduced ? 1 : 0);
  const fade = useSharedValue(1);

  useEffect(() => {
    onShown?.();
    if (!reduced) {
      pop.value = withSpring(1, { damping: 14, stiffness: 120 });
      words.value = withDelay(250, withTiming(1, { duration: 500, easing: Easing.out(Easing.cubic) }));
    }
    const t = setTimeout(() => setMinDone(true), reduced ? 600 : MIN_MS);
    return () => clearTimeout(t);
    // Runs once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready || !minDone) return;
    const ms = reduced ? 150 : 350;
    fade.value = withTiming(0, { duration: ms });
    const t = setTimeout(() => setGone(true), ms + 50);
    return () => clearTimeout(t);
  }, [ready, minDone, reduced, fade]);

  const rootStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
  const mascotStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const wordsStyle = useAnimatedStyle(() => ({ opacity: words.value, transform: [{ translateY: (1 - words.value) * 12 }] }));

  if (gone) return null;
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface, zIndex: 10 }, rootStyle]}
      pointerEvents={ready && minDone ? "none" : "auto"}
      accessibilityLabel={`${APP_NAME}, loading`}
    >
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <View className="flex-1 items-center justify-center gap-2">
        <Animated.View style={mascotStyle}>
          <Text className="font-bold text-4xl tracking-tight text-ink">
            {APP_NAME}
            <Text className="text-success">.</Text>
          </Text>
        </Animated.View>
        <Animated.View style={wordsStyle}>
          <Text className="font-regular text-sm text-muted">{TAGLINE}</Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}
