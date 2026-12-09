// A sample Writing report for the paywall (PREMIUM_PLAN.md 2.1): the same parts a real
// report has (band, the 4 criteria, one marked fix), with a clearly labelled example
// essay, so students see what they pay for. The overall band follows the server's
// rounding from the four criteria (6.0, 6.5, 6.0, 5.5 -> 6.0).
import { Text, View } from "react-native";

import { CriterionRow } from "./parts";

const CRITERIA = [
  { name: "Task response", score: 6.0 },
  { name: "Coherence and cohesion", score: 6.5 },
  { name: "Lexical resource", score: 6.0 },
  { name: "Grammar range and accuracy", score: 5.5 },
];

export function SampleReport() {
  return (
    <View className="gap-4 rounded-card bg-field p-4" accessible accessibilityLabel="Sample Writing report: band 6.0, with criteria scores and a marked fix">
      <View className="flex-row items-center justify-between">
        <Text className="font-semibold text-heading text-ink">What a Writing report shows</Text>
        <View className="rounded-full bg-card px-2.5 py-1">
          <Text className="font-semibold text-[11px] text-muted">Sample</Text>
        </View>
      </View>
      <View className="flex-row items-end gap-2">
        <Text className="font-bold text-display text-ink">6.0</Text>
        <Text className="pb-2 font-regular text-caption text-muted">Writing Task 2 · example essay</Text>
      </View>
      <View className="gap-3">
        {CRITERIA.map((c) => (
          <CriterionRow key={c.name} name={c.name} score={c.score} />
        ))}
      </View>
      <View className="gap-1.5 rounded-option bg-card p-3.5">
        <Text className="font-regular text-sm leading-6 text-ink">
          In my opinion, <Text className="bg-marker">the governments should invest more money for</Text> public transport.
        </Text>
        <Text className="font-regular text-sm text-muted line-through">the governments should invest more money for</Text>
        <Text className="font-semibold text-sm text-ink">governments should invest more money in</Text>
        <Text className="font-regular text-xs text-muted">Grammar · articles and prepositions</Text>
      </View>
    </View>
  );
}
