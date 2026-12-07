// Pieces shared by the Writing and Speaking reports.
import { router } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Container, useBreakpoint } from "@/components/layout";
import type { MascotMood } from "@/components/Mascot";
import { IconButton, ProgressBar } from "@/components/ui";

export function ReportShell({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { isTablet } = useBreakpoint();
  const pad = isTablet ? "px-8" : "px-4";
  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      <View className={pad}>
        <Container width="form">
          <View className="h-14 flex-row items-center gap-3">
            <IconButton icon="arrow-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))} />
            <Text className="flex-1 font-semibold text-base text-ink" numberOfLines={1}>
              {title}
            </Text>
          </View>
        </Container>
      </View>
      <ScrollView className="flex-1" contentContainerClassName={pad} contentContainerStyle={{ paddingBottom: 24 }}>
        <Container width="form" className="gap-5 pt-2">
          {children}
        </Container>
      </ScrollView>
      {footer ? (
        <View className="border-t border-line bg-surface px-4 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
          <Container width="form" className="gap-2">
            {footer}
          </Container>
        </View>
      ) : null}
    </View>
  );
}

/** The band in a lime ring, with a label and a short line under it. `children` (e.g. the
 * criteria grid) sits to the right of the ring. */
export function BandHero({
  band,
  label,
  sub,
  children,
}: {
  band: number;
  label: string;
  mood?: MascotMood;
  sub?: string;
  children?: ReactNode;
}) {
  return (
    <View className="flex-row items-center gap-4" accessible accessibilityLabel={`${label}: band ${band.toFixed(1)}${sub ? `. ${sub}` : ""}`}>
      <View className="items-center gap-1">
        <View className="h-[88px] w-[88px] items-center justify-center rounded-full border-[6px] border-lime">
          <Text className="font-bold text-[28px] text-ink">{band.toFixed(1)}</Text>
        </View>
        {sub ? <Text className="font-regular text-xs text-muted">{sub}</Text> : null}
      </View>
      <View className="flex-1">
        {children ?? (
          <>
            <Text className="font-regular text-sm text-muted">{label}</Text>
            <Text className="font-bold text-2xl text-ink">Band {band.toFixed(1)}</Text>
          </>
        )}
      </View>
    </View>
  );
}

/** Two-by-two criteria scores beside the band ring. */
export function CriteriaGrid({ items }: { items: { name: string; score: number }[] }) {
  return (
    <View className="flex-row flex-wrap gap-y-2.5">
      {items.map((c) => (
        <View key={c.name} className="w-1/2 pr-2">
          <Text className="font-regular text-xs text-muted" numberOfLines={1}>
            {c.name}
          </Text>
          <Text className="font-bold text-base text-ink">{c.score.toFixed(1)}</Text>
        </View>
      ))}
    </View>
  );
}

export function CriterionRow({ name, score, note }: { name: string; score: number; note?: string }) {
  return (
    <View className="gap-1.5">
      <View className="flex-row items-center justify-between">
        <Text className="font-semibold text-sm text-ink">{name}</Text>
        <Text className="font-bold text-base text-ink">{score.toFixed(1)}</Text>
      </View>
      <ProgressBar value={score / 9} tone={score >= 7 ? "lime" : score >= 6 ? "purple" : "orange"} />
      {note ? <Text className="font-regular text-sm text-muted">{note}</Text> : null}
    </View>
  );
}
