// Smooth band-score line for the Progress screen, with a dark tooltip on the latest point.
import { useState } from "react";
import { Text, View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";

import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

/** Catmull-Rom curve through the points, as an SVG path. */
export function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

export function TrendChart({ bands, target }: { bands: number[]; target: number }) {
  const { colors } = useAppTheme();
  const [width, setWidth] = useState(300);
  const height = 160;
  const pad = 14;
  const min = Math.max(0, Math.floor(Math.min(...bands, target) - 1));
  const max = Math.min(9, Math.ceil(Math.max(...bands, target) + 0.5));
  const y = (b: number) => pad + (1 - (b - min) / Math.max(0.5, max - min)) * (height - pad * 2);
  const pts = bands.map((b, i) => ({ x: pad + (bands.length === 1 ? (width - pad * 2) / 2 : (i / (bands.length - 1)) * (width - pad * 2)), y: y(b) }));
  const last = pts[pts.length - 1];

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityLabel={`Band trend: ${bands.join(", ")}`}>
      <Svg width={width} height={height}>
        <Line x1={pad} x2={width - pad} y1={y(target)} y2={y(target)} stroke={brand.charcoal} strokeDasharray="6 6" strokeWidth={1.5} />
        <Path d={smoothPath(pts)} stroke={brand.blue} strokeWidth={4} fill="none" strokeLinecap="round" />
        {pts.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={i === pts.length - 1 ? 6 : 3.5} fill={i === pts.length - 1 ? brand.blue : colors.card} stroke={brand.blue} strokeWidth={2} />
        ))}
      </Svg>
      {last ? (
        <View className="absolute rounded-full bg-charcoal px-2.5 py-1" style={{ left: Math.min(width - 48, Math.max(0, last.x - 22)), top: Math.max(0, last.y - 34) }}>
          <Text className="font-bold text-xs text-white">{bands[bands.length - 1].toFixed(1)}</Text>
        </View>
      ) : null}
      <View className="flex-row items-center gap-1.5 pt-1">
        <View className="h-0.5 w-4 bg-charcoal" />
        <Text className="font-regular text-xs text-muted">Target {target.toFixed(1)}</Text>
      </View>
    </View>
  );
}
