// 5-minute micro drills (PRD Flow 3). Opened from a review ("Fix X") with ?tag=, or from
// the Practice Hub to browse all of them.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { IconButton, PageTitle, Screen, Tag } from "@/components/ui";
import { tagLabel } from "@/lib/tags";
import { type TestSummary, useBestBands, useDrills } from "@/lib/tests";
import { useAppTheme } from "@/theme/useAppTheme";

function DrillRow({ t, done }: { t: TestSummary; done: boolean }) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/test/[id]", params: { id: t.id, context: "drill" } })}
      accessibilityRole="button"
      className="flex-row items-center gap-3 rounded-card border-2 border-b-4 border-line bg-card p-4 active:opacity-80"
    >
      <View className="h-11 w-11 items-center justify-center rounded-full bg-lime/20">
        <Ionicons name="flash" size={20} color={colors.limeText} />
      </View>
      <View className="flex-1 gap-1">
        <Text className="font-bold text-base text-ink">{t.title}</Text>
        <View className="flex-row gap-1.5">
          <Tag label="5 min" />
          <Tag tone="purple" label={tagLabel(t.skill_tags.find((s) => s !== "vocab") ?? t.skill_tags[0])} />
        </View>
      </View>
      {done ? <Ionicons name="checkmark-circle" size={22} color={colors.limeText} /> : <Ionicons name="chevron-forward" size={20} color={colors.muted} />}
    </Pressable>
  );
}

export default function Drills() {
  const { tag } = useLocalSearchParams<{ tag?: string }>();
  const matching = useDrills(tag);
  const all = useDrills();
  const best = useBestBands();
  const list = tag && (matching.data?.length ?? 0) > 0 ? matching.data! : all.data ?? [];
  const noMatch = !!tag && matching.isSuccess && matching.data.length === 0;

  return (
    <Screen width="form">
      <View className="h-16 flex-row items-center">
        <IconButton icon="arrow-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/practice"))} />
      </View>
      <View className="gap-5">
        <PageTitle
          title={tag && !noMatch ? `Fix: ${tagLabel(tag)}` : "Micro drills"}
          subtitle={
            noMatch
              ? `There's no drill for ${tagLabel(tag)} yet. Try one of these, or practise a full task.`
              : "Five minutes each. Every answer updates your weakness tracker."
          }
        />
        <View className="gap-3">
          {list.map((t) => (
            <DrillRow key={t.id} t={t} done={!!best.data?.[t.id]} />
          ))}
        </View>
      </View>
    </Screen>
  );
}
