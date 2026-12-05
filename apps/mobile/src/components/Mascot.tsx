// Placeholder for the PRD's 3D green study-glasses mascot. Every screen renders the
// mascot through this component, so swapping in the real artwork (from the Stitch
// designs) is a change in this one file.
import Ionicons from "@expo/vector-icons/Ionicons";
import { View } from "react-native";

import { type IconName } from "./ui";

export type MascotMood = "wave" | "celebrate" | "puzzled" | "think" | "fire";

const moodIcon: Record<MascotMood, IconName> = {
  wave: "happy-outline",
  celebrate: "trophy-outline",
  puzzled: "help-outline",
  think: "bulb-outline",
  fire: "flame-outline",
};

export function Mascot({ mood = "wave", size = 120, glow = false }: { mood?: MascotMood; size?: number; glow?: boolean }) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Mascot"
      className="items-center justify-center"
      style={{ width: size * 1.4, height: size * 1.4 }}
    >
      {glow ? (
        <View className="absolute rounded-full bg-lime/25" style={{ width: size * 1.4, height: size * 1.4 }} />
      ) : null}
      <View className="items-center justify-center rounded-full bg-lime" style={{ width: size, height: size }}>
        <Ionicons name={moodIcon[mood]} size={size * 0.5} color="#242424" />
      </View>
    </View>
  );
}
