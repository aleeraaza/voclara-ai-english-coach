// A mock exam in progress, and its Mock Diagnostic Summary once all four modules are in
// (PRD Flow 5). The overall band is computed on the server with the PRD 10.3 rounding.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { Button, Card, IconButton, ProgressBar, Screen, SectionLabel, Tag } from "@/components/ui";
import { MODULE_LABEL } from "@/lib/tags";
import { MOCK_ORDER, useMock, useTestsBySlug } from "@/lib/tests";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

export default function MockSessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const mock = useMock(id);
  const tests = useTestsBySlug(MOCK_ORDER.map((m) => m.slug));
  const m = mock.data;

  if (mock.isPending || tests.isPending) {
    return (
      <View className="flex-1 items-center justify-center bg-surface">
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }
  if (!m) {
    return (
      <Screen width="form">
        <Text className="pt-20 text-center font-regular text-base text-muted">Mock not found.</Text>
      </Screen>
    );
  }

  const next = MOCK_ORDER.find((s) => m.bands[s.module] === undefined);
  const doneCount = MOCK_ORDER.filter((s) => m.bands[s.module] !== undefined).length;
  const complete = !!m.completed_at;

  function open(slug: string) {
    const t = tests.data?.[slug];
    if (t) router.push({ pathname: "/test/[id]", params: { id: t.id, context: "mock", mock: m!.id } });
  }

  return (
    <Screen
      width="form"
      footer={
        complete ? (
          <Button variant="lime" label="Back to Home" onPress={() => router.replace("/home")} />
        ) : next ? (
          <Button variant="lime" label={`Start ${MODULE_LABEL[next.module]}`} onPress={() => open(next.slug)} />
        ) : undefined
      }
    >
      <View className="h-16 flex-row items-center gap-3">
        <IconButton icon="arrow-back" label="Back" onPress={() => router.replace("/mock")} />
        <Text className="font-bold text-lg text-ink">{complete ? "Mock Diagnostic Summary" : "Mock exam"}</Text>
      </View>
      <View className="gap-5">
        {complete ? (
          <View className="items-center gap-3 rounded-card border-b-4 border-shade/40 bg-charcoal p-6">
            <Mascot mood="celebrate" size={90} glow />
            <Text className="font-bold text-xs uppercase tracking-wider text-lime">Overall band</Text>
            <Text className="font-bold text-5xl text-white">{m.overall_band?.toFixed(1)}</Text>
          </View>
        ) : (
          <Card className="gap-2">
            <SectionLabel label="Progress" />
            <ProgressBar value={doneCount / 4} />
            <Text className="font-medium text-sm text-muted">{doneCount} of 4 modules done. Take a short break between modules if you need one.</Text>
          </Card>
        )}
        <View className="gap-3">
          {MOCK_ORDER.map((s, i) => {
            const band = m.bands[s.module];
            const isNext = next?.module === s.module && !complete;
            return (
              <View key={s.module} className="flex-row items-center gap-3 rounded-card border-2 border-line bg-card p-4">
                <View className={band !== undefined ? "h-10 w-10 items-center justify-center rounded-full bg-lime" : "h-10 w-10 items-center justify-center rounded-full bg-field"}>
                  {band !== undefined ? (
                    <Ionicons name="checkmark" size={20} color={brand.charcoal} />
                  ) : (
                    <Text className="font-bold text-sm text-ink">{i + 1}</Text>
                  )}
                </View>
                <View className="flex-1">
                  <Text className="font-bold text-base text-ink">{MODULE_LABEL[s.module]}</Text>
                  <Text className="font-regular text-sm text-muted">{s.minutes} mins</Text>
                </View>
                {band !== undefined ? <Tag tone="lime" label={`Band ${band.toFixed(1)}`} /> : isNext ? <Tag tone="orange" label="Next" /> : null}
              </View>
            );
          })}
        </View>
        {complete ? (
          <Text className="text-center font-regular text-xs text-muted">
            Open each result from the Progress tab to see the full diagnosis. IELTS-style estimate, not an official score.
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}
