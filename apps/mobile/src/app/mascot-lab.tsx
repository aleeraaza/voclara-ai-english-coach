// Development-only gallery of every mascot mood (open /mascot-lab in a dev build or
// Expo Go). The root layout only registers this route when __DEV__ is true, so it never
// ships to students.
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { Mascot, type MascotMood } from "@/components/Mascot";
import { MascotSay } from "@/components/MascotSay";
import { Button, PageTitle, Screen } from "@/components/ui";

const MOODS: MascotMood[] = ["wave", "celebrate", "fire", "think", "oops", "listen", "sleepy", "worried", "curious", "shy", "peek"];
const LINES = ["Hi! I'm your IELTS study buddy.", "Band 8+? Ambitious. I love it!", "30 days is close! I'll keep your plan tight."];

export default function MascotLab() {
  const [line, setLine] = useState(0);
  // /mascot-lab?art=black|white: one still mascot on a flat colour. Two captures (black and
  // white) give the transparent splash image (scripts/splash-art.mjs works out the alpha).
  const { art } = useLocalSearchParams<{ art?: string }>();
  if (art === "black" || art === "white") {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: art === "black" ? "#000000" : "#FFFFFF" }}>
        <Mascot mood="wave" size={240} still />
      </View>
    );
  }
  return (
    <Screen width="wide">
      <View className="gap-6 py-4">
        <PageTitle title="Mascot lab" subtitle="Every mood, plus talking. Development builds only." />
        <View className="flex-row flex-wrap gap-3">
          {MOODS.map((m) => (
            <View key={m} className="w-[30%] min-w-28 items-center gap-1 rounded-card bg-card p-3">
              <Mascot mood={m} size={64} />
              <Text className="font-bold text-sm text-ink">{m}</Text>
            </View>
          ))}
        </View>
        <MascotSay text={LINES[line]} mood={line === 2 ? "worried" : line === 1 ? "fire" : "wave"} size={60} />
        <Button label="Next line" onPress={() => setLine((l) => (l + 1) % LINES.length)} />
      </View>
    </Screen>
  );
}
