// Grey placeholder shapes shown while data loads, instead of "Loading..." text
// (PREMIUM_PLAN.md 1.4). They pulse gently, and hold still with Reduce Motion on.
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import { cn } from "@/lib/utils";

/** One grey block. Size it with className (h-6 w-1/2 ...). */
export function Skeleton({ className }: { className?: string }) {
  const reduce = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!reduce) opacity.set(withRepeat(withTiming(0.45, { duration: 800 }), -1, true));
  }, [reduce, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={style} className={cn("rounded-field bg-ink/[0.07]", className)} />;
}

/** A white tile with a caption line and a title line, the shape of most Bento tiles. */
export function SkeletonTile({ className, lines = 2 }: { className?: string; lines?: number }) {
  return (
    <View className={cn("gap-2.5 rounded-card bg-card p-4", className)}>
      <Skeleton className="h-3 w-1/3" />
      <Skeleton className="h-6 w-2/3" />
      {lines > 2 ? <Skeleton className="h-3 w-1/2" /> : null}
    </View>
  );
}

/** A whole tab page while its first data loads: a title and a few tiles. */
export function SkeletonPage({ tiles = 3 }: { tiles?: number }) {
  const { t } = useTranslation();
  return (
    <View className="gap-3" accessible accessibilityLabel={t("common.loading")} accessibilityRole="progressbar">
      <View className="gap-2 px-1 pb-3 pt-2">
        <Skeleton className="h-7 w-1/2" />
        <Skeleton className="h-4 w-1/3" />
      </View>
      <SkeletonTile className="h-[150px]" lines={3} />
      {Array.from({ length: tiles - 1 }, (_, i) => (
        <SkeletonTile key={i} />
      ))}
    </View>
  );
}
