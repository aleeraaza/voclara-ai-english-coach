// Grouped bar chart for Academic Writing Task 1 prompts, drawn from the chart data in the
// test (so no image hosting is needed). Series colours come from the brand palette.
import { Text, View } from "react-native";
import Svg, { G, Line, Rect, Text as SvgText } from "react-native-svg";

import type { ChartData } from "@/lib/tests";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

const SERIES = [brand.purple, brand.orange, brand.lime];

export function BarChart({ data, width = 320 }: { data: ChartData; width?: number }) {
  const { colors } = useAppTheme();
  const height = 200;
  const left = 32;
  const bottom = 28;
  const top = 8;
  const max = Math.max(...data.series.flatMap((s) => s.values), 1);
  const niceMax = Math.ceil(max / 20) * 20;
  const plotW = width - left - 8;
  const plotH = height - top - bottom;
  const groupW = plotW / data.categories.length;
  const barW = Math.min(22, (groupW - 12) / data.series.length);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(niceMax * f));

  return (
    <View className="gap-2" accessibilityLabel={`${data.title}. ${data.series.map((s) => `${s.name}: ${s.values.join(", ")}`).join("; ")}`}>
      <Text className="font-bold text-sm text-ink">{data.title}</Text>
      <Svg width={width} height={height}>
        {ticks.map((t) => {
          const y = top + plotH - (t / niceMax) * plotH;
          return (
            <Line key={`g${t}`} x1={left} x2={width - 8} y1={y} y2={y} stroke={colors.line} strokeWidth={1} />
          );
        })}
        {ticks.map((t) => (
          <SvgText key={`t${t}`} x={left - 6} y={top + plotH - (t / niceMax) * plotH + 4} fontSize={10} fill={colors.muted} textAnchor="end">
            {t}
          </SvgText>
        ))}
        {data.categories.map((c, ci) => {
          const gx = left + ci * groupW + (groupW - barW * data.series.length) / 2;
          return (
            <G key={`c${c}`}>
              {data.series.map((s, si) => {
                const v = s.values[ci] ?? 0;
                const h = (v / niceMax) * plotH;
                return (
                  <Rect key={`${c}-${s.name}`} x={gx + si * barW} y={top + plotH - h} width={barW - 2} height={h} rx={3} fill={SERIES[si % SERIES.length]} />
                );
              })}
              <SvgText x={left + ci * groupW + groupW / 2} y={height - 10} fontSize={11} fill={colors.ink} textAnchor="middle">
                {c}
              </SvgText>
            </G>
          );
        })}
      </Svg>
      <View className="flex-row flex-wrap gap-3">
        {data.series.map((s, si) => (
          <View key={s.name} className="flex-row items-center gap-1.5">
            <View className="h-3 w-3 rounded-sm" style={{ backgroundColor: SERIES[si % SERIES.length] }} />
            <Text className="font-medium text-xs text-ink">{s.name}</Text>
          </View>
        ))}
        <Text className="font-regular text-xs text-muted">Values in {data.unit}</Text>
      </View>
    </View>
  );
}
