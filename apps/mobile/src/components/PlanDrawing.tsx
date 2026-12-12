// Maps, plans and diagrams for labelling questions, drawn from data in the test (original
// artwork, no image hosting). Blocks are rooms, paths, green spaces or water; markers are
// the letters to choose (a plan) or the question numbers to label (a diagram).
import { View } from "react-native";
import Svg, { Circle, G, Path, Rect, Text as SvgText } from "react-native-svg";

import type { Plan, PlanShape } from "@/lib/questionGroups";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

const FONT = "Outfit_600SemiBold";

export function PlanDrawing({ plan, label, highlight }: { plan: Plan; label: string; highlight?: string }) {
  const { colors } = useAppTheme();
  const fill: Record<NonNullable<PlanShape["kind"]>, string> = {
    room: colors.field,
    path: colors.line,
    green: brand.successSoft,
    water: brand.blueSoft,
  };
  const names = plan.shapes.filter((s) => s.label).map((s) => s.label);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${label}. Places shown: ${names.join(", ")}. Markers: ${plan.markers.map((m) => m.key).join(", ")}.`}
      className="w-full overflow-hidden rounded-option bg-card"
      style={{ aspectRatio: plan.width / plan.height }}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${plan.width} ${plan.height}`}>
        <Rect x={0} y={0} width={plan.width} height={plan.height} fill={colors.paper} stroke={colors.line} strokeWidth={2} />
        {plan.shapes.map((s, i) => {
          const kind = s.kind ?? "room";
          return (
            <G key={`s${i}`}>
              <Rect
                x={s.x}
                y={s.y}
                width={s.w}
                height={s.h}
                rx={kind === "path" ? 2 : 6}
                fill={fill[kind]}
                // Paths are plain grey strips; blocks get a thin outline.
                stroke={kind === "path" ? "none" : colors.muted}
                strokeWidth={1}
              />
              {s.label ? (
                <SvgText x={s.x + s.w / 2} y={s.y + s.h / 2 + 4} fontSize={11} fontFamily={FONT} fill={colors.ink} textAnchor="middle">
                  {s.label}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        {plan.start ? (
          <G>
            <Circle cx={plan.start.x} cy={plan.start.y} r={5} fill={colors.ink} />
            <SvgText x={plan.start.x + 9} y={plan.start.y + 4} fontSize={10} fontFamily={FONT} fill={colors.ink}>
              {plan.start.label}
            </SvgText>
          </G>
        ) : null}
        {plan.markers.map((m) => (
          <G key={`m${m.key}`}>
            <Circle cx={m.x} cy={m.y} r={11} fill={highlight === m.key ? colors.ink : brand.blue} stroke={colors.paper} strokeWidth={2} />
            <SvgText x={m.x} y={m.y + 4} fontSize={11} fontFamily={FONT} fill={brand.white} textAnchor="middle">
              {m.key}
            </SvgText>
          </G>
        ))}
        {plan.north ? (
          <G>
            <Path d={`M ${plan.width - 22} 34 L ${plan.width - 16} 16 L ${plan.width - 10} 34 Z`} fill={colors.ink} />
            <SvgText x={plan.width - 16} y={46} fontSize={10} fontFamily={FONT} fill={colors.ink} textAnchor="middle">
              N
            </SvgText>
          </G>
        ) : null}
      </Svg>
    </View>
  );
}
