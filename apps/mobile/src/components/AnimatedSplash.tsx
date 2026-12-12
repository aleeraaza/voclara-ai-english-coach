// The one launch screen. On Android and iOS that is the native splash (Pip on white, from
// app.json), held until the app is ready and then faded out; nothing is drawn over it, so
// there is only one splash. The web has no native splash, so this draws the same picture
// (Pip centred on white) and fades it out once the app is ready.
import { useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { Mascot } from "@/components/Mascot";
import { APP_NAME } from "@/lib/brand";
import { useAppTheme } from "@/theme/useAppTheme";

export function AnimatedSplash({ ready }: { ready: boolean }) {
  if (Platform.OS !== "web") return null;
  return <WebSplash ready={ready} />;
}

function WebSplash({ ready }: { ready: boolean }) {
  const reduced = useReducedMotion();
  const { colors } = useAppTheme();
  const [gone, setGone] = useState(false);
  const fade = useSharedValue(1);

  useEffect(() => {
    if (!ready) return;
    const ms = reduced ? 0 : 250;
    fade.value = withTiming(0, { duration: ms });
    const t = setTimeout(() => setGone(true), ms + 50);
    return () => clearTimeout(t);
  }, [ready, reduced, fade]);

  const style = useAnimatedStyle(() => ({ opacity: fade.value }));
  if (gone) return null;
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.paper, zIndex: 10 }, style]}
      pointerEvents={ready ? "none" : "auto"}
      accessibilityLabel={`${APP_NAME}, loading`}
    >
      <View className="flex-1 items-center justify-center">
        <Mascot mood="idle" size={120} shadow={false} />
      </View>
    </Animated.View>
  );
}
