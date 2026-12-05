// Pieces shared by the Writing and Speaking reports.
import { router } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Container, useBreakpoint } from "@/components/layout";
import { Mascot, type MascotMood } from "@/components/Mascot";
import { IconButton, ProgressBar } from "@/components/ui";

export function ReportShell({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { isTablet } = useBreakpoint();
  const pad = isTablet ? "px-8" : "px-5";
  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      <View className={pad}>
        <Container width="form">
          <View className="h-16 flex-row items-center gap-3">
            <IconButton icon="arrow-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))} />
            <Text className="flex-1 font-bold text-lg text-ink" numberOfLines={1}>
              {title}
            </Text>
          </View>
        </Container>
      </View>
      <ScrollView className="flex-1" contentContainerClassName={pad} contentContainerStyle={{ paddingBottom: 24 }}>
        <Container width="form" className="gap-4">
          {children}
        </Container>
      </ScrollView>
      {footer ? (
        <View className="border-t-2 border-line bg-surface px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
          <Container width="form" className="gap-2">
            {footer}
          </Container>
        </View>
      ) : null}
    </View>
  );
}

export function BandHero({ band, label, mood, sub }: { band: number; label: string; mood: MascotMood; sub?: string }) {
  return (
    <View className="flex-row items-center gap-4 rounded-card border-b-4 border-shade/40 bg-charcoal p-5">
      <Mascot mood={mood} size={64} glow />
      <View className="flex-1 gap-1">
        <Text className="font-bold text-xs uppercase tracking-wider text-lime">{label}</Text>
        <Text className="font-bold text-4xl text-white">Band {band.toFixed(1)}</Text>
        {sub ? <Text className="font-regular text-sm text-white">{sub}</Text> : null}
      </View>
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
