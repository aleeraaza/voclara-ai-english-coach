// The app's mascot: an original round lime "bun" (our own artwork, no third-party assets).
// No arms or legs: emotion comes from the eyes, mouth, blush and squash-and-stretch, so
// nothing can look detached. Drawn with react-native-svg, animated with Reanimated:
//   - mood    -> face + body motion (a short "pop" plays when it changes, so the mascot
//                visibly reacts to what the user just did)
//   - look    -> where the eyes point (-1..1), e.g. following text as the user types
//   - talking -> the mouth moves while a speech bubble types (see MascotSay)
// Every screen renders the mascot through this component, so a future Rive version can
// replace this file without touching the screens.
import { type ReactNode, useEffect, useId, useRef } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";

import { brand, mascotColors as c } from "@/theme/tokens";

export type MascotMood =
  | "wave"
  | "celebrate"
  | "fire"
  | "think"
  | "oops"
  | "listen"
  | "sleepy"
  | "worried"
  | "curious"
  | "shy"
  | "peek";

export type MascotLook = { x: number; y: number };

const LABEL: Record<MascotMood, string> = {
  wave: "Mascot smiling hello",
  celebrate: "Mascot celebrating",
  fire: "Mascot cheering your streak",
  think: "Mascot thinking",
  oops: "Mascot saying oops",
  listen: "Mascot listening with headphones",
  sleepy: "Mascot sleeping",
  worried: "Mascot looking worried",
  curious: "Mascot watching you type",
  shy: "Mascot covering its eyes",
  peek: "Mascot peeking",
};

/** Loop length per mood (ms). */
const LOOP: Record<MascotMood, number> = {
  wave: 1800,
  celebrate: 900,
  fire: 520,
  think: 3000,
  oops: 1100,
  listen: 2000,
  sleepy: 3600,
  worried: 320,
  curious: 2600,
  shy: 2400,
  peek: 2400,
};

/** Default gaze per mood when the screen doesn't steer it. */
const GAZE: Partial<Record<MascotMood, MascotLook>> = { think: { x: 0.6, y: -0.7 }, worried: { x: 0, y: 0.3 } };

/** Body pose for a mood at loop time t (0..1). Runs on the UI thread. */
function pose(mood: MascotMood, t: number) {
  "worklet";
  const s = Math.sin(2 * Math.PI * t);
  const up = Math.sin(Math.PI * t); // 0 -> 1 -> 0, for hops
  let tx = 0;
  let ty = 0;
  let rot = 0;
  let sx = 1 + 0.025 * s; // gentle breathing by default
  let sy = 1 - 0.025 * s;
  switch (mood) {
    case "wave":
      rot = 7 * s;
      break;
    case "celebrate":
      ty = -26 * up;
      sy = 0.92 + 0.12 * up;
      sx = 1.08 - 0.1 * up;
      break;
    case "fire":
      ty = -8 * up;
      sy = 0.96 + 0.06 * up;
      sx = 1.04 - 0.05 * up;
      break;
    case "think":
      rot = -6 + 3 * s;
      break;
    case "oops":
      rot = 6 * s;
      break;
    case "listen":
      rot = 5 * s;
      ty = -2 * Math.abs(s);
      break;
    case "sleepy":
      sx = 1 + 0.05 * s;
      sy = 1 - 0.05 * s;
      break;
    case "worried":
      tx = 2.5 * s;
      break;
    case "shy":
    case "peek":
      ty = 4;
      sx = 1.04 + 0.01 * s;
      sy = 0.95 - 0.01 * s;
      break;
    default:
      break;
  }
  return { tx, ty, rot, sx, sy };
}

const INK = brand.charcoal;
const line = { stroke: INK, strokeWidth: 5, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
// Joint positions in the 200x200 artwork, as transform-origin percentages of a layer.
const pct = (x: number, y: number) => `${x / 2}% ${y / 2}%`;
const EYE_Y = 104;
const MOUTH_Y = 132;

function useLoop(ms: number, on: boolean): SharedValue<number> {
  const v = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(v);
    v.value = 0;
    if (on) v.value = withRepeat(withTiming(1, { duration: ms, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(v);
  }, [ms, on, v]);
  return v;
}

function Layer({ size, children, style }: { size: number; children: ReactNode; style?: object }) {
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        {children}
      </Svg>
    </Animated.View>
  );
}

function OpenEye({ cx, r = 1 }: { cx: number; r?: number }) {
  return (
    <G>
      <Ellipse cx={cx} cy={EYE_Y} rx={12 * r} ry={15 * r} fill={INK} />
      <Circle cx={cx + 4 * r} cy={EYE_Y - 6 * r} r={4.6 * r} fill={brand.white} />
      <Circle cx={cx - 3.5 * r} cy={EYE_Y + 5 * r} r={2.2 * r} fill={brand.white} />
    </G>
  );
}

function Eyes({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case "celebrate":
    case "listen":
      return <Path d={`M64 ${EYE_Y + 4} Q74 ${EYE_Y - 9} 84 ${EYE_Y + 4} M116 ${EYE_Y + 4} Q126 ${EYE_Y - 9} 136 ${EYE_Y + 4}`} {...line} />;
    case "sleepy":
      return <Path d={`M64 ${EYE_Y} Q74 ${EYE_Y + 8} 84 ${EYE_Y} M116 ${EYE_Y} Q126 ${EYE_Y + 8} 136 ${EYE_Y}`} {...line} />;
    case "shy":
      return <Path d={`M66 ${EYE_Y - 8} L80 ${EYE_Y} L66 ${EYE_Y + 8} M134 ${EYE_Y - 8} L120 ${EYE_Y} L134 ${EYE_Y + 8}`} {...line} />;
    case "peek":
      return (
        <G>
          <Path d={`M66 ${EYE_Y - 8} L80 ${EYE_Y} L66 ${EYE_Y + 8}`} {...line} />
          <OpenEye cx={126} r={0.85} />
        </G>
      );
    case "oops":
      return (
        <G>
          <Circle cx={74} cy={EYE_Y} r={13} fill={brand.white} stroke={INK} strokeWidth={3} />
          <Circle cx={126} cy={EYE_Y} r={13} fill={brand.white} stroke={INK} strokeWidth={3} />
          <Circle cx={74} cy={EYE_Y + 1} r={5.5} fill={INK} />
          <Circle cx={126} cy={EYE_Y + 1} r={5.5} fill={INK} />
        </G>
      );
    default:
      return (
        <G>
          <OpenEye cx={74} />
          <OpenEye cx={126} />
        </G>
      );
  }
}

function Brows({ mood }: { mood: MascotMood }) {
  if (mood === "fire") return <Path d="M60 84 L86 90 M140 84 L114 90" {...line} />;
  if (mood === "worried") return <Path d="M62 90 L86 82 M138 90 L114 82" {...line} />;
  if (mood === "think") return <Path d="M114 82 Q126 76 138 82" {...line} />;
  if (mood === "oops") return <Path d="M62 80 Q74 72 86 80 M114 80 Q126 72 138 80" {...line} />;
  return null;
}

function Mouth({ mood }: { mood: MascotMood }) {
  const y = MOUTH_Y;
  switch (mood) {
    case "celebrate":
    case "fire":
      return (
        <G>
          <Path d={`M86 ${y - 4} Q100 ${y + 22} 114 ${y - 4} Z`} fill={c.mouth} stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
          <Path d={`M93 ${y + 7} Q100 ${y + 2} 107 ${y + 7} Q103 ${y + 13} 100 ${y + 13} Q97 ${y + 13} 93 ${y + 7} Z`} fill={c.tongue} />
        </G>
      );
    case "oops":
      return <Ellipse cx={100} cy={y + 4} rx={6} ry={7} fill={c.mouth} stroke={INK} strokeWidth={3.5} />;
    case "think":
      return <Path d={`M92 ${y + 2} Q100 ${y - 2} 108 ${y + 1}`} {...line} />;
    case "worried":
      return <Path d={`M88 ${y + 4} Q94 ${y - 1} 100 ${y + 4} Q106 ${y + 9} 112 ${y + 4}`} {...line} />;
    case "sleepy":
      return <Ellipse cx={100} cy={y + 2} rx={4} ry={3} fill={c.mouth} />;
    case "shy":
    case "peek":
      return <Path d={`M90 ${y} Q95 ${y + 6} 100 ${y} Q105 ${y + 6} 110 ${y}`} {...line} strokeWidth={4} />;
    case "curious":
      return <Ellipse cx={100} cy={y + 2} rx={4.5} ry={5} fill={c.mouth} stroke={INK} strokeWidth={3} />;
    default:
      return <Path d={`M88 ${y - 2} Q100 ${y + 12} 112 ${y - 2}`} {...line} />;
  }
}

export function Mascot({
  mood = "wave",
  size = 120,
  glow = false,
  look,
  talking = false,
  still = false,
  shadow = true,
}: {
  mood?: MascotMood;
  size?: number;
  glow?: boolean;
  look?: MascotLook;
  talking?: boolean;
  /** Freeze the idle motion (the splash art is drawn from a still mascot). */
  still?: boolean;
  /** Off when the screen draws its own ground shadow (e.g. while the mascot rolls). */
  shadow?: boolean;
}) {
  const box = size * 1.4;
  const k = box / 200; // artwork units -> pixels
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const reduced = useReducedMotion();
  const on = !reduced && !still;

  const t = useLoop(LOOP[mood], on);
  const fx = useLoop(1200, on);
  const blink = useSharedValue(1);
  const pop = useSharedValue(1);
  const talk = useSharedValue(0);
  const lookX = useSharedValue(0);
  const lookY = useSharedValue(0);

  // A quick squash-pop whenever the mood changes, so a reaction is noticeable.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (on) pop.value = withSequence(withTiming(0.86, { duration: 90 }), withSpring(1, { damping: 6, stiffness: 220 }));
  }, [mood, on, pop]);

  const gaze = look ?? GAZE[mood] ?? { x: 0, y: 0 };
  useEffect(() => {
    const d = { duration: on ? 160 : 0 };
    lookX.value = withTiming(Math.max(-1, Math.min(1, gaze.x)), d);
    lookY.value = withTiming(Math.max(-1, Math.min(1, gaze.y)), d);
  }, [gaze.x, gaze.y, lookX, lookY, on]);

  const blinks = mood === "wave" || mood === "fire" || mood === "think" || mood === "worried" || mood === "curious";
  useEffect(() => {
    cancelAnimation(blink);
    blink.value = 1;
    if (on && blinks) {
      // Each mascot gets its own rhythm, so several on one screen do not blink in sync.
      const gap = 2600 + Math.random() * 2200;
      blink.value = withRepeat(withSequence(withDelay(gap, withTiming(0.1, { duration: 80 })), withTiming(1, { duration: 100 })), -1);
    }
    return () => cancelAnimation(blink);
  }, [blink, blinks, on]);

  useEffect(() => {
    cancelAnimation(talk);
    talk.value = 0;
    if (talking && on) talk.value = withRepeat(withTiming(1, { duration: 130 }), -1, true);
    return () => cancelAnimation(talk);
  }, [talk, talking, on]);

  const bodyStyle = useAnimatedStyle(() => {
    const p = pose(mood, t.value);
    const lean = mood === "curious" ? lookX.value * 5 : 0;
    return {
      transform: [
        { translateX: p.tx * k },
        { translateY: p.ty * k },
        { rotate: `${p.rot + lean}deg` },
        { scaleX: p.sx * pop.value },
        { scaleY: p.sy * (2 - pop.value) },
      ],
    };
  });
  const lookStyle = useAnimatedStyle(() => ({ transform: [{ translateX: lookX.value * 7 * k }, { translateY: lookY.value * 5 * k }] }));
  const blinkStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));
  const talkStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.25 + 0.75 * talk.value }] }));
  const fxStyle = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * Math.sin(Math.PI * fx.value) }));
  const flameStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + 0.08 * Math.sin(Math.PI * fx.value) }] }));

  const blush = mood === "shy" || mood === "peek" ? 0.85 : 0.5;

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
        <Layer size={box} style={[{ transformOrigin: pct(100, 186) }, flameStyle]}>
          <Defs>
            <LinearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.flameTop} />
              <Stop offset="1" stopColor={c.flameBottom} />
            </LinearGradient>
          </Defs>
          <Path
            d="M100 6 C124 30 170 52 172 116 C174 160 142 188 100 188 C58 188 26 160 28 116 C30 74 58 62 70 34 C78 56 88 60 92 48 C96 36 96 22 100 6 Z"
            fill={`url(#${id}f)`}
            opacity={0.9}
          />
        </Layer>
      ) : null}

      {shadow ? (
        <Layer size={box}>
          <Ellipse cx={100} cy={184} rx={58} ry={7} fill={brand.shade} opacity={0.18} />
        </Layer>
      ) : null}

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transformOrigin: pct(100, 178) }, bodyStyle]}>
        <Layer size={box}>
          <Defs>
            <RadialGradient id={`${id}b`} cx="36%" cy="30%" r="78%">
              <Stop offset="0" stopColor={c.bellyLight} />
              <Stop offset="0.35" stopColor={c.bodyLight} />
              <Stop offset="0.8" stopColor={c.bodyMid} />
              <Stop offset="1" stopColor={c.bodyDark} />
            </RadialGradient>
          </Defs>
          {/* Bun body: a soft dome on a flat-ish base. */}
          <Path
            d="M100 46 C152 46 184 82 184 128 C184 166 150 180 100 180 C50 180 16 166 16 128 C16 82 48 46 100 46 Z"
            fill={`url(#${id}b)`}
            stroke={c.outline}
            strokeWidth={3}
          />
          {/* Top swirl, like the pinch on a steamed bun. */}
          <Path d="M88 50 C86 36 98 28 108 34 C116 39 112 49 103 47" stroke={c.outline} strokeWidth={4} fill="none" strokeLinecap="round" />
          <Ellipse cx={62} cy={78} rx={16} ry={9} fill={brand.white} opacity={0.45} transform="rotate(-28 62 78)" />
          <Ellipse cx={52} cy={128} rx={11} ry={7} fill={c.blush} opacity={blush} />
          <Ellipse cx={148} cy={128} rx={11} ry={7} fill={c.blush} opacity={blush} />
          <Brows mood={mood} />
          {talking ? null : <Mouth mood={mood} />}
          {mood === "listen" ? (
            <G>
              <Path d="M24 120 C24 40 176 40 176 120" {...line} strokeWidth={8} />
              <Rect x={12} y={104} width={20} height={34} rx={9} fill={brand.purple} stroke={INK} strokeWidth={3} />
              <Rect x={168} y={104} width={20} height={34} rx={9} fill={brand.purple} stroke={INK} strokeWidth={3} />
            </G>
          ) : null}
        </Layer>

        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, lookStyle]}>
          <Layer size={box} style={[{ transformOrigin: pct(100, EYE_Y) }, blinkStyle]}>
            <Eyes mood={mood} />
          </Layer>
        </Animated.View>

        {talking ? (
          <Layer size={box} style={[{ transformOrigin: pct(100, MOUTH_Y + 4) }, talkStyle]}>
            <Ellipse cx={100} cy={MOUTH_Y + 4} rx={9} ry={8} fill={c.mouth} stroke={INK} strokeWidth={3.5} />
          </Layer>
        ) : null}
      </Animated.View>

      <Layer size={box} style={fxStyle}>
        {mood === "celebrate" ? (
          <G>
            <Rect x={22} y={30} width={9} height={13} rx={2} fill={brand.lime} transform="rotate(-20 26 36)" />
            <Rect x={170} y={26} width={9} height={13} rx={2} fill={brand.orange} transform="rotate(25 174 32)" />
            <Rect x={54} y={8} width={8} height={12} rx={2} fill={brand.purple} transform="rotate(15 58 14)" />
            <Rect x={140} y={6} width={8} height={12} rx={2} fill={c.blush} transform="rotate(-30 144 12)" />
            <Path d="M182 60 L186 70 L196 74 L186 78 L182 88 L178 78 L168 74 L178 70 Z" fill={c.flameTop} />
            <Path d="M14 62 L17 69 L24 72 L17 75 L14 82 L11 75 L4 72 L11 69 Z" fill={c.flameTop} />
          </G>
        ) : null}
        {mood === "think" ? (
          <G>
            <Circle cx={160} cy={46} r={4} fill={brand.white} stroke={INK} strokeWidth={2.5} />
            <Circle cx={170} cy={32} r={6} fill={brand.white} stroke={INK} strokeWidth={2.5} />
            <Rect x={150} y={2} width={46} height={24} rx={12} fill={brand.white} stroke={INK} strokeWidth={2.5} />
            <Circle cx={163} cy={14} r={3} fill={INK} />
            <Circle cx={173} cy={14} r={3} fill={INK} />
            <Circle cx={183} cy={14} r={3} fill={INK} />
          </G>
        ) : null}
        {mood === "oops" ? (
          <SvgText x={162} y={50} fontSize={40} fontWeight="700" fill={brand.purple} stroke={INK} strokeWidth={2}>
            ?
          </SvgText>
        ) : null}
        {mood === "oops" || mood === "worried" ? (
          <Path d="M36 62 C32 70 30 74 33 78 C36 81 41 79 41 74 C41 70 38 67 36 62 Z" fill={c.sweat} stroke={INK} strokeWidth={2} />
        ) : null}
        {mood === "listen" ? (
          <G>
            <Path d="M170 40 L170 18 L182 14 L182 34" stroke={INK} strokeWidth={3} fill="none" />
            <Circle cx={166} cy={41} r={5} fill={INK} />
            <Circle cx={178} cy={35} r={5} fill={INK} />
          </G>
        ) : null}
        {mood === "sleepy" ? (
          <G>
            <SvgText x={150} y={52} fontSize={16} fontWeight="700" fill={brand.purple}>
              z
            </SvgText>
            <SvgText x={162} y={36} fontSize={20} fontWeight="700" fill={brand.purple}>
              z
            </SvgText>
            <SvgText x={176} y={18} fontSize={24} fontWeight="700" fill={brand.purple}>
              z
            </SvgText>
          </G>
        ) : null}
      </Layer>
    </View>
  );
}
