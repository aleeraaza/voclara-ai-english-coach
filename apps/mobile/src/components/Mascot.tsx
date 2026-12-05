// The app's mascot: an original green study-buddy dino with glasses (our own artwork, no
// third-party assets). Drawn with react-native-svg and animated with Reanimated, in layers:
// each moving part (body, tail, arms, eyes, effects) is a full-size SVG in its own
// Animated.View, so it can rotate around its joint without any SVG transform maths.
// Every screen renders the mascot through this component, so a future Rive version can
// replace this file without touching the screens.
import { type ReactNode, useEffect, useId } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";

import { brand, mascotColors as c } from "@/theme/tokens";

export type MascotMood = "wave" | "celebrate" | "fire" | "think" | "oops" | "listen" | "sleepy" | "worried";

const LABEL: Record<MascotMood, string> = {
  wave: "Mascot waving hello",
  celebrate: "Mascot celebrating",
  fire: "Mascot cheering your streak",
  think: "Mascot thinking",
  oops: "Mascot saying oops",
  listen: "Mascot listening with headphones",
  sleepy: "Mascot sleeping",
  worried: "Mascot looking worried",
};

type Motion = { kind: "ty" | "tx" | "rot" | "scale"; range: [number, number]; ms: number };
type ArmMotion = { range: [number, number]; ms: number } | null;

/** Per mood: whole-body loop, left arm, right arm (degrees, clockwise positive). */
const MOTION: Record<MascotMood, { body: Motion; armL: ArmMotion; armR: ArmMotion }> = {
  wave: { body: { kind: "ty", range: [0, -5], ms: 2400 }, armL: null, armR: { range: [-75, -115], ms: 700 } },
  celebrate: {
    body: { kind: "ty", range: [0, -24], ms: 1000 },
    armL: { range: [84, 104], ms: 500 },
    armR: { range: [-84, -104], ms: 500 },
  },
  fire: { body: { kind: "ty", range: [0, -9], ms: 600 }, armL: null, armR: { range: [-80, -115], ms: 600 } },
  think: { body: { kind: "rot", range: [-4, 4], ms: 3000 }, armL: { range: [-150, -158], ms: 1600 }, armR: null },
  oops: { body: { kind: "rot", range: [3, -3], ms: 2400 }, armL: null, armR: { range: [-135, -150], ms: 350 } },
  listen: { body: { kind: "rot", range: [-5, 5], ms: 2000 }, armL: null, armR: null },
  sleepy: { body: { kind: "scale", range: [1, 1.035], ms: 3200 }, armL: null, armR: null },
  worried: {
    body: { kind: "tx", range: [-3, 3], ms: 250 },
    armL: { range: [98, 106], ms: 500 },
    armR: { range: [-98, -106], ms: 500 },
  },
};

// The artwork uses viewBox -10 -10 220 220. A joint at artwork point (x, y) becomes a
// transform-origin percentage of the layer, so pivots stay right at every size.
const origin = (x: number, y: number) => `${((x + 10) / 220) * 100}% ${((y + 10) / 220) * 100}%`;

/** A value that swings 0 -> 1 -> 0 forever (or stays 0 when motion is off). */
function useSwing(ms: number, on: boolean): SharedValue<number> {
  const v = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(v);
    v.value = 0;
    if (on && ms > 0) v.value = withRepeat(withTiming(1, { duration: ms / 2, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(v);
  }, [ms, on, v]);
  return v;
}

function Layer({ size, children, style }: { size: number; children: ReactNode; style?: object }) {
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width={size} height={size} viewBox="-10 -10 220 220">
        {children}
      </Svg>
    </Animated.View>
  );
}

function Arm({ side }: { side: "l" | "r" }) {
  const sx = side === "l" ? 62 : 138;
  const hx = side === "l" ? 40 : 160;
  const d = `M${sx} 118 L${hx} 147`;
  return (
    <G>
      <Path d={d} stroke={c.limbLine} strokeWidth={20} strokeLinecap="round" />
      <Circle cx={hx} cy={147} r={11} fill={c.limbLine} />
      <Path d={d} stroke={c.limb} strokeWidth={15} strokeLinecap="round" />
      <Circle cx={hx} cy={147} r={8.5} fill={c.limb} />
      <Circle cx={hx + (side === "l" ? -2 : 2)} cy={144} r={3} fill={c.bodyLight} opacity={0.7} />
    </G>
  );
}

const INK = brand.charcoal;
const line = { stroke: INK, strokeWidth: 4, fill: "none", strokeLinecap: "round" as const };

export function Mascot({ mood = "wave", size = 120, glow = false }: { mood?: MascotMood; size?: number; glow?: boolean }) {
  const box = size * 1.4;
  const k = box / 220; // artwork units -> pixels
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const reduced = useReducedMotion();
  const on = !reduced;
  const m = MOTION[mood];

  const body = useSwing(m.body.ms, on);
  const armL = useSwing(m.armL?.ms ?? 0, on);
  const armR = useSwing(m.armR?.ms ?? 0, on);
  const tail = useSwing(1600, on);
  const fx = useSwing(1200, on);
  const blink = useSharedValue(1);

  useEffect(() => {
    cancelAnimation(blink);
    blink.value = 1;
    if (on && mood !== "sleepy") {
      blink.value = withRepeat(
        withSequence(withDelay(3600, withTiming(0.1, { duration: 90 })), withTiming(1, { duration: 110 })),
        -1,
      );
    }
    return () => cancelAnimation(blink);
  }, [blink, mood, on]);

  const bodyStyle = useAnimatedStyle(() => {
    const t = interpolate(body.value, [0, 1], m.body.range);
    switch (m.body.kind) {
      case "ty":
        return { transform: [{ translateY: t * k }] };
      case "tx":
        return { transform: [{ translateX: t * k }] };
      case "rot":
        return { transform: [{ rotate: `${t}deg` }] };
      default:
        return { transform: [{ scaleX: t }, { scaleY: 2 - t }] };
    }
  });
  const armLStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${m.armL ? interpolate(armL.value, [0, 1], m.armL.range) : 0}deg` }],
  }));
  const armRStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${m.armR ? interpolate(armR.value, [0, 1], m.armR.range) : 0}deg` }],
  }));
  const tailStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${interpolate(tail.value, [0, 1], [0, -14])}deg` }] }));
  const eyeStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));
  const fxStyle = useAnimatedStyle(() => ({ opacity: interpolate(fx.value, [0, 1], [0.5, 1]) }));
  const flameStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: interpolate(fx.value, [0, 1], [1, 1.1]) }] }));

  const eyesOpen = mood === "wave" || mood === "fire" || mood === "think" || mood === "oops" || mood === "worried";
  const look = mood === "think" ? { x: 3, y: -4 } : { x: 0, y: 0 };
  const pupil = mood === "worried" ? 5 : 6.5;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={LABEL[mood]}
      className="items-center justify-center"
      style={{ width: box, height: box }}
    >
      {glow ? <View className="absolute rounded-full bg-lime/25" style={{ width: box, height: box }} /> : null}

      {mood === "fire" ? (
        <Layer size={box} style={[{ transformOrigin: origin(100, 198) }, flameStyle]}>
          <Defs>
            <LinearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.flameTop} />
              <Stop offset="1" stopColor={c.flameBottom} />
            </LinearGradient>
          </Defs>
          <Path
            d="M100 0 C126 28 172 50 170 112 C168 162 138 198 100 198 C62 198 32 162 30 112 C28 70 58 56 70 26 C78 50 88 54 92 42 C96 30 96 16 100 0 Z"
            fill={`url(#${id}f)`}
            opacity={0.9}
          />
          <Path
            d="M100 40 C118 62 146 78 144 120 C142 156 124 180 100 180 C76 180 58 156 56 120 C55 92 74 82 82 64 C88 78 94 76 96 66 Z"
            fill={c.flameCore}
            opacity={0.85}
          />
        </Layer>
      ) : null}

      <Layer size={box}>
        <Ellipse cx={100} cy={192} rx={46} ry={7} fill={brand.shade} opacity={0.22} />
      </Layer>

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transformOrigin: origin(100, 184) }, bodyStyle]}>
        <Layer size={box} style={[{ transformOrigin: origin(146, 148) }, tailStyle]}>
          <Path d="M146 148 C174 150 186 134 190 112 C178 128 166 134 148 132 Z" fill={c.bodyDark} />
        </Layer>

        <Layer size={box}>
          <Defs>
            <RadialGradient id={`${id}b`} cx="38%" cy="28%" r="80%">
              <Stop offset="0" stopColor={c.bodyLight} />
              <Stop offset="0.55" stopColor={c.bodyMid} />
              <Stop offset="1" stopColor={c.bodyDark} />
            </RadialGradient>
            <RadialGradient id={`${id}y`} cx="45%" cy="35%" r="70%">
              <Stop offset="0" stopColor={c.bellyLight} />
              <Stop offset="1" stopColor={c.bellyDark} />
            </RadialGradient>
          </Defs>
          <Path
            d="M76 32 L83 13 L93 28 Z M91 27 L100 6 L109 27 Z M107 28 L117 13 L124 32 Z"
            fill={brand.orange}
            stroke={c.spikeLine}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Ellipse cx={80} cy={184} rx={15} ry={8} fill={c.feet} />
          <Ellipse cx={120} cy={184} rx={15} ry={8} fill={c.feet} />
          <Path
            d="M100 22 C141 22 157 51 155 82 C154 100 151 108 153 122 C157 161 133 184 100 184 C67 184 43 161 47 122 C49 108 46 100 45 82 C43 51 59 22 100 22 Z"
            fill={`url(#${id}b)`}
          />
          <Ellipse cx={100} cy={144} rx={31} ry={32} fill={`url(#${id}y)`} />
          <Path
            d="M88 132 Q100 136 112 132 M86 146 Q100 150 114 146 M88 160 Q100 164 112 160"
            stroke={c.bellyLine}
            strokeWidth={2.5}
            fill="none"
            strokeLinecap="round"
          />
        </Layer>

        <Layer size={box} style={[{ transformOrigin: origin(62, 118) }, armLStyle]}>
          <Arm side="l" />
        </Layer>
        <Layer size={box} style={[{ transformOrigin: origin(138, 118) }, armRStyle]}>
          <Arm side="r" />
        </Layer>

        <Layer size={box}>
          <Ellipse cx={64} cy={106} rx={8} ry={5} fill={c.blush} opacity={0.55} />
          <Ellipse cx={136} cy={106} rx={8} ry={5} fill={c.blush} opacity={0.55} />
        </Layer>

        <Layer size={box} style={[{ transformOrigin: origin(100, 82) }, eyeStyle]}>
          {eyesOpen ? (
            <G>
              <Ellipse cx={80} cy={82} rx={12.5} ry={13.5} fill={brand.white} />
              <Ellipse cx={120} cy={82} rx={12.5} ry={13.5} fill={brand.white} />
              <Circle cx={82 + look.x} cy={84 + look.y} r={pupil} fill={INK} />
              <Circle cx={122 + look.x} cy={84 + look.y} r={pupil} fill={INK} />
              <Circle cx={84.5 + look.x} cy={81 + look.y} r={2.2} fill={brand.white} />
              <Circle cx={124.5 + look.x} cy={81 + look.y} r={2.2} fill={brand.white} />
            </G>
          ) : mood === "sleepy" ? (
            <Path d="M71 84 Q80 90 89 84 M111 84 Q120 90 129 84" {...line} />
          ) : (
            <Path d="M71 86 Q80 75 89 86 M111 86 Q120 75 129 86" {...line} />
          )}
        </Layer>

        <Layer size={box}>
          <Circle cx={80} cy={82} r={18} fill={brand.white} fillOpacity={0.14} stroke={INK} strokeWidth={4} />
          <Circle cx={120} cy={82} r={18} fill={brand.white} fillOpacity={0.14} stroke={INK} strokeWidth={4} />
          <Path d="M98 80 Q100 76 102 80 M62 80 L49 75 M138 80 L151 75" {...line} />
          <Path d="M69 72 L75 69" stroke={brand.white} strokeWidth={3} strokeLinecap="round" opacity={0.8} />
          {mood === "fire" ? <Path d="M64 58 L90 64 M136 58 L110 64" {...line} strokeWidth={5} /> : null}
          {mood === "oops" ? <Path d="M106 56 Q120 48 134 56" {...line} strokeWidth={4.5} /> : null}
          {mood === "worried" ? <Path d="M66 62 L90 56 M134 62 L110 56" {...line} strokeWidth={4.5} /> : null}
          {mood === "wave" || mood === "listen" ? <Path d="M89 107 Q100 118 111 107" {...line} /> : null}
          {mood === "celebrate" || mood === "fire" ? (
            <G>
              <Path d="M86 104 Q100 128 114 104 Z" fill={c.mouth} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
              <Path d="M93 115 Q100 110 107 115 Q103 121 100 121 Q97 121 93 115 Z" fill={c.tongue} />
            </G>
          ) : null}
          {mood === "oops" ? <Ellipse cx={100} cy={112} rx={5.5} ry={6.5} fill={c.mouth} stroke={INK} strokeWidth={3} /> : null}
          {mood === "think" ? <Path d="M92 111 Q100 107 109 110" {...line} /> : null}
          {mood === "worried" ? <Path d="M88 112 Q94 107 100 112 Q106 117 112 112" {...line} /> : null}
          {mood === "sleepy" ? <Path d="M95 110 Q100 113 105 110" {...line} strokeWidth={3.5} /> : null}
          {mood === "listen" ? (
            <G>
              <Path d="M47 84 C47 26 153 26 153 84" {...line} strokeWidth={7} />
              <Rect x={37} y={72} width={17} height={30} rx={8} fill={brand.purple} stroke={INK} strokeWidth={3} />
              <Rect x={146} y={72} width={17} height={30} rx={8} fill={brand.purple} stroke={INK} strokeWidth={3} />
            </G>
          ) : null}
        </Layer>
      </Animated.View>

      <Layer size={box} style={fxStyle}>
        {mood === "celebrate" ? (
          <G>
            <Rect x={34} y={20} width={8} height={12} rx={2} fill={brand.lime} transform="rotate(-20 38 26)" />
            <Rect x={158} y={14} width={8} height={12} rx={2} fill={brand.orange} transform="rotate(25 162 20)" />
            <Rect x={66} y={-2} width={7} height={11} rx={2} fill={brand.purple} transform="rotate(15 70 3)" />
            <Rect x={132} y={-4} width={7} height={11} rx={2} fill={c.blush} transform="rotate(-30 136 1)" />
            <Path d="M172 30 L176 40 L186 44 L176 48 L172 58 L168 48 L158 44 L168 40 Z" fill={c.flameTop} />
            <Path d="M26 30 L29 37 L36 40 L29 43 L26 50 L23 43 L16 40 L23 37 Z" fill={c.flameTop} />
          </G>
        ) : null}
        {mood === "think" ? (
          <G>
            <Circle cx={150} cy={44} r={4} fill={brand.white} stroke={INK} strokeWidth={2.5} />
            <Circle cx={161} cy={30} r={6} fill={brand.white} stroke={INK} strokeWidth={2.5} />
            <Rect x={160} y={-4} width={44} height={26} rx={13} fill={brand.white} stroke={INK} strokeWidth={2.5} />
            <Circle cx={172} cy={9} r={3} fill={INK} />
            <Circle cx={182} cy={9} r={3} fill={INK} />
            <Circle cx={192} cy={9} r={3} fill={INK} />
          </G>
        ) : null}
        {mood === "oops" ? (
          <SvgText x={158} y={44} fontSize={40} fontWeight="700" fill={brand.purple} stroke={INK} strokeWidth={2}>
            ?
          </SvgText>
        ) : null}
        {mood === "oops" || mood === "worried" ? (
          <Path d="M48 50 C44 58 42 62 45 66 C48 69 53 67 53 62 C53 58 50 55 48 50 Z" fill={c.sweat} stroke={INK} strokeWidth={2} />
        ) : null}
        {mood === "listen" ? (
          <G>
            <Path d="M164 52 L164 30 L176 26 L176 46" stroke={INK} strokeWidth={3} fill="none" />
            <Circle cx={160} cy={53} r={5} fill={INK} />
            <Circle cx={172} cy={47} r={5} fill={INK} />
            <Path d="M32 46 L32 28" stroke={INK} strokeWidth={3} />
            <Circle cx={28} cy={47} r={5} fill={INK} />
          </G>
        ) : null}
        {mood === "sleepy" ? (
          <G>
            <SvgText x={146} y={56} fontSize={16} fontWeight="700" fill={brand.purple}>
              z
            </SvgText>
            <SvgText x={158} y={40} fontSize={20} fontWeight="700" fill={brand.purple}>
              z
            </SvgText>
            <SvgText x={172} y={22} fontSize={24} fontWeight="700" fill={brand.purple}>
              z
            </SvgText>
          </G>
        ) : null}
      </Layer>
    </View>
  );
}
