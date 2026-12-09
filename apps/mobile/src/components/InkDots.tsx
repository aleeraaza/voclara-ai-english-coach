// The ink-dot streak (PREMIUM_PLAN.md 1.3): one dot per study day this week, Monday to
// Sunday. Days next to each other join with an ink line, so a full week becomes one line.
import { View } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";

import { brand } from "@/theme/tokens";

const EMPTY = "#DADDE3";

export function InkDots({ days, width = 140 }: { days: boolean[]; width?: number }) {
  const step = width / 7;
  const x = (i: number) => step / 2 + i * step;
  const r = Math.min(6, step / 3.4);
  const studied = days.filter(Boolean).length;
  return (
    <View accessible accessibilityLabel={`Studied ${studied} of 7 days this week`}>
      <Svg width={width} height={r * 2 + 2}>
        {days.map((on, i) =>
          on && days[i + 1] ? <Line key={`l${i}`} x1={x(i)} x2={x(i + 1)} y1={r + 1} y2={r + 1} stroke={brand.blue} strokeWidth={3} /> : null,
        )}
        {days.map((on, i) => (
          <Circle key={i} cx={x(i)} cy={r + 1} r={on ? r : r * 0.72} fill={on ? brand.blue : EMPTY} />
        ))}
      </Svg>
    </View>
  );
}
