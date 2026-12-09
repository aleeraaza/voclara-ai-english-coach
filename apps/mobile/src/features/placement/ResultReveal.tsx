// The quick-check result: the starting band as an honest range, one row per skill with a
// bar, and the 2 weak spots to fix first. The top part (with the app name) is also the
// image people share. Clearly labelled as an estimate; the full band check goes deeper.
import * as Haptics from "expo-haptics";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

import { Mascot } from "@/components/Mascot";
import { Button, type IconName, IconChip, ListCard, Notice, Screen } from "@/components/ui";
import { shareCard } from "@/features/share/share";
import { APP_NAME, TAGLINE } from "@/lib/brand";
import { formatBandRange, overallFromSkills, type PlacementResult, type Skill } from "@/lib/placement";
import { daysUntil } from "@/lib/profile";
import { resultShareText } from "@/lib/share";
import { tagLabel } from "@/lib/tags";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";

const SKILL_ROWS: { skill: Skill; label: string; icon: IconName }[] = [
  { skill: "listening", label: "Listening", icon: "headset-outline" },
  { skill: "reading", label: "Reading", icon: "book-outline" },
  { skill: "writing", label: "Writing", icon: "create-outline" },
  { skill: "speaking", label: "Speaking", icon: "mic-outline" },
];

/** A band out of 9 as a bar that fills once on arrival. */
function BandBar({ band, delay }: { band: number; delay: number }) {
  const reduced = useReducedMotion();
  const fill = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) fill.value = withDelay(delay, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [delay, fill, reduced]);
  const style = useAnimatedStyle(() => ({ width: `${(band / 9) * 100 * fill.value}%` }));
  return (
    <View className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-field">
      {/* Animated.View takes no className (Reanimated), so it gets plain styles. */}
      <Animated.View style={[{ height: "100%", borderRadius: 999, backgroundColor: brand.blue }, style]} />
    </View>
  );
}

export function ResultReveal({
  result,
  target,
  examDate,
  weakTags,
  note,
  referralCode,
  onContinue,
}: {
  result: PlacementResult;
  target: number;
  examDate?: string | null;
  /** Weak spots to show first (from the AI samples, then the questions). */
  weakTags: string[];
  /** Why a skill wasn't measured, if one wasn't. */
  note?: string | null;
  referralCode?: string | null;
  onContinue: () => void;
}) {
  const card = useRef<ComponentRef<typeof View>>(null);
  const [sharing, setSharing] = useState(false);
  const overall = overallFromSkills(result.skills) ?? result.band_low;
  const high = Math.min(9, overall + 0.5);
  const top = [...new Set(weakTags)].slice(0, 2);
  const days = daysUntil(examDate ?? null);

  useEffect(() => {
    const t = setTimeout(() => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined), 900);
    return () => clearTimeout(t);
  }, []);

  async function share() {
    setSharing(true);
    try {
      await shareCard(card, resultShareText(overall, target, referralCode));
    } finally {
      setSharing(false);
    }
  }

  return (
    <Screen tone="paper"
      width="form"
      footer={
        <View className="gap-1">
          <Button label="Build my daily plan" onPress={onContinue} />
          <Button variant="ghost" label="Share my result" icon="share-social-outline" loading={sharing} onPress={() => void share()} />
        </View>
      }
    >
      <View className="gap-6 pt-6">
        {/* This part is also the image people share, so it carries the app name. */}
        <View ref={card} collapsable={false} className="gap-5 bg-paper pb-1">
          <View className="items-center gap-1" accessible accessibilityLabel={`Your starting band ${formatBandRange(overall, high)}, target ${target.toFixed(1)}`}>
            <Mascot mood="celebrate" size={60} />
            <Text className="mt-1 font-regular text-sm text-muted">Your starting band</Text>
            <Text className="font-bold text-5xl tracking-tight text-ink">{formatBandRange(overall, high)}</Text>
            <Text className="font-regular text-sm text-muted">
              Target {target.toFixed(1)}
              {days != null ? ` · test in ${days} days` : ""}
            </Text>
          </View>
          <ListCard>
            {SKILL_ROWS.map((r, i) => {
              const band = result.skills[r.skill];
              return (
                <View
                  key={r.skill}
                  className={cn("min-h-14 flex-row items-center gap-3 px-3.5 py-3", i < SKILL_ROWS.length - 1 && "border-b border-line")}
                  accessible
                  accessibilityLabel={`${r.label}: ${band ? band.toFixed(1) : "not measured yet"}`}
                >
                  <IconChip icon={r.icon} size={36} />
                  <View className="flex-1">
                    <Text className="font-semibold text-[15px] text-ink">{r.label}</Text>
                    {band ? <BandBar band={band} delay={300 + i * 120} /> : <Text className="font-regular text-[13px] text-muted">Not measured yet</Text>}
                  </View>
                  <Text className="w-10 text-right font-bold text-base text-ink">{band ? band.toFixed(1) : "–"}</Text>
                </View>
              );
            })}
          </ListCard>
          <Text className="text-center font-medium text-xs text-muted">
            {APP_NAME} · {referralCode ? `code ${referralCode} for a free speaking check` : TAGLINE}
          </Text>
        </View>

        {top.length ? (
          <View className="gap-2.5">
            <Text className="font-semibold text-[15px] text-ink">Fix these first</Text>
            <View className="flex-row flex-wrap gap-2">
              {top.map((t) => (
                <View key={t} className="rounded-full bg-field px-3 py-1.5">
                  <Text className="font-medium text-sm text-ink">{tagLabel(t)}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {note ? <Notice text={note} /> : null}
        <Text className="font-regular text-xs text-muted">
          A 10-minute estimate, not an official score. Your full band check confirms it.
        </Text>
      </View>
    </Screen>
  );
}
