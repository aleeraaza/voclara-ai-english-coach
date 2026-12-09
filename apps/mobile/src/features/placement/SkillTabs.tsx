// The four-skill strip at the top of the quick check (Listening · Reading · Writing ·
// Speaking). Each bar fills as that skill's questions are answered, so students see where
// they are in the check and what's left.
import { Text, View } from "react-native";

import type { Skill } from "@/lib/placement";
import { cn } from "@/lib/utils";

const LABELS: Record<Skill, string> = { listening: "Listening", reading: "Reading", writing: "Writing", speaking: "Speaking" };
const ORDER: Skill[] = ["listening", "reading", "writing", "speaking"];

/** `active`: the skill on screen now. `fill`: 0-1 per skill (missing = 0). */
export function SkillTabs({ active, fill }: { active: Skill; fill: Partial<Record<Skill, number>> }) {
  return (
    <View className="flex-row gap-2" accessible accessibilityLabel={`Quick check: ${LABELS[active]}`}>
      {ORDER.map((s) => {
        const pct = Math.round(Math.min(1, Math.max(0, fill[s] ?? 0)) * 100);
        return (
          <View key={s} className="flex-1 gap-1.5">
            <View className="h-1 overflow-hidden rounded-full bg-field">
              <View className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
            </View>
            <Text className={cn("text-center text-xs", s === active ? "font-bold text-ink" : "font-medium text-muted")} numberOfLines={1}>
              {LABELS[s]}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
