// Pip the ink drop: the app's mascot (our own artwork, PREMIUM_PLAN.md 1.3). No arms:
// when Pip needs a gesture it sprouts two floating ink droplets as hands. Drawn with
// react-native-svg, animated with Reanimated:
//   - mood    -> face, props and body motion (a short squash plays when it changes, so
//                Pip visibly reacts to what the user just did)
//   - look    -> where the eyes point (-1..1), e.g. following text as the user types
//   - talking -> the mouth moves while a speech bubble types (see MascotSay)
// Every screen renders the mascot through this component, so a future Rive version can
// replace this file without touching the screens. Pip never sits beside band scores.
import { type ReactNode, useEffect, useRef } from "react";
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
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

import { mascotColors as c } from "@/theme/tokens";

/** Pip's own moods (see the table in PREMIUM_PLAN.md 1.3). */
type PipMood =
  | "hello"
  | "idle"
  | "think"
  | "listen"
  | "speak"
  | "write"
  | "read"
  | "correct"
  | "oops"
  | "celebrate"
  | "sleepy"
  | "graduate"
  | "worried"
  | "curious"
  | "shy"
  | "peek";

/** Older names that screens still use; each maps onto a Pip mood. */
type LegacyMood = "wave" | "fire";

export type MascotMood = PipMood | LegacyMood;
export type MascotLook = { x: number; y: number };

const ALIAS: Record<LegacyMood, PipMood> = { wave: "hello", fire: "celebrate" };
const resolve = (m: MascotMood): PipMood => (m in ALIAS ? ALIAS[m as LegacyMood] : (m as PipMood));

/** Every mood, for the mascot lab. */
export const PIP_MOODS: PipMood[] = [
  "hello",
  "idle",
  "think",
  "listen",
  "speak",
  "write",
  "read",
  "correct",
  "oops",
  "celebrate",
  "sleepy",
  "graduate",
  "worried",
  "curious",
  "shy",
  "peek",
];

const LABEL: Record<PipMood, string> = {
  hello: "Pip the ink drop waving hello",
  idle: "Pip the ink drop",
  think: "Pip thinking",
  listen: "Pip listening with headphones",
  speak: "Pip speaking",
  write: "Pip writing",
  read: "Pip reading",
  correct: "Pip cheering a right answer",
  oops: "Pip saying oops",
  celebrate: "Pip celebrating",
  sleepy: "Pip sleeping",
  graduate: "Pip in a graduation cap",
  worried: "Pip looking worried",
  curious: "Pip watching you type",
  shy: "Pip covering its eyes",
  peek: "Pip peeking",
};

/** Loop length per mood (ms). */
const LOOP: Record<PipMood, number> = {
  hello: 1800,
  idle: 3000,
  think: 2600,
  listen: 1200,
  speak: 700,
  write: 2400,
  read: 3200,
  correct: 1800,
  oops: 2600,
  celebrate: 900,
  sleepy: 3800,
  graduate: 3000,
  worried: 320,
  curious: 2600,
  shy: 2400,
  peek: 2400,
};

/** Default gaze per mood when the screen doesn't steer it. */
const GAZE: Partial<Record<PipMood, MascotLook>> = {
  think: { x: 0.6, y: -0.8 },
  write: { x: 0, y: 0.8 },
  read: { x: 0, y: 0.7 },
};

/** Body pose for a mood at loop time t (0..1). Runs on the UI thread. */
function pose(mood: PipMood, t: number) {
  "worklet";
  const s = Math.sin(2 * Math.PI * t);
  const up = Math.sin(Math.PI * t); // 0 -> 1 -> 0, for hops
  let tx = 0;
  let ty = 0;
  let rot = 0;
  let sx = 1 + 0.03 * s; // gentle breathing by default
  let sy = 1 - 0.03 * s;
  switch (mood) {
    case "hello":
      rot = 6 * s;
      break;
    case "think":
      rot = 4 * s;
      break;
    case "listen":
      rot = 4 * Math.max(0, s);
      ty = 1.5 * Math.max(0, s);
      break;
    case "speak":
      ty = -3 * up;
      break;
    case "write":
      rot = 12 + 2 * s;
      break;
    case "read":
      tx = 3 * s;
      break;
    case "correct": {
      // A quick hop, then rest for the second half of the loop.
      const h = t < 0.5 ? Math.sin(Math.PI * t * 2) : 0;
      ty = -24 * h;
      sx = 1 - 0.06 * h;
      sy = 1 + 0.06 * h;
      break;
    }
    case "celebrate":
      ty = -26 * up;
      sy = 0.92 + 0.12 * up;
      sx = 1.08 - 0.1 * up;
      break;
    case "oops": {
      // Splat flat, then pull back together.
      const k = t < 0.3 ? t / 0.3 : t < 0.7 ? 1 - (t - 0.3) / 0.4 : 0;
      sx = 1 + 0.18 * k;
      sy = 1 - 0.18 * k;
      break;
    }
    case "sleepy":
      sx = 1 + 0.05 * s;
      sy = 1 - 0.05 * s;
      break;
    case "worried":
      tx = 2.5 * s;
      break;
    case "shy":
    case "peek":
      ty = 3;
      sx = 1.03 + 0.01 * s;
      sy = 0.96 - 0.01 * s;
      break;
    default:
      break;
  }
  return { tx, ty, rot, sx, sy };
}

// Joint positions in the 200x200 artwork, as transform-origin percentages of a layer.
const pct = (x: number, y: number) => `${x / 2}% ${y / 2}%`;
const EYE_Y = 124;
const MOUTH_Y = 152;
const BODY = "M100 16 C104 30 160 86 160 128 C160 162 133 186 100 186 C67 186 40 162 40 128 C40 86 96 30 100 16 Z";
const white = { fill: "none", stroke: c.eyeWhite, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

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

/** A floating ink droplet: Pip's "hand". */
function Droplet({ x, y, r = 1 }: { x: number; y: number; r?: number }) {
  return <Ellipse cx={x} cy={y} rx={11 * r} ry={13 * r} fill={c.ink} stroke={c.outline} strokeWidth={3} />;
}

function Eyes({ mood }: { mood: PipMood }) {
  switch (mood) {
    case "correct":
    case "celebrate":
    case "graduate":
      return <Path d={`M72 ${EYE_Y + 4} Q83 ${EYE_Y - 10} 94 ${EYE_Y + 4} M106 ${EYE_Y + 4} Q117 ${EYE_Y - 10} 128 ${EYE_Y + 4}`} {...white} strokeWidth={5} />;
    case "sleepy":
      return <Path d={`M74 ${EYE_Y + 2} Q83 ${EYE_Y + 9} 92 ${EYE_Y + 2} M108 ${EYE_Y + 2} Q117 ${EYE_Y + 9} 126 ${EYE_Y + 2}`} {...white} strokeWidth={4.5} />;
    case "oops":
    case "worried":
      return (
        <G>
          <Ellipse cx={82} cy={EYE_Y - 2} rx={13} ry={15} fill={c.eyeWhite} />
          <Ellipse cx={118} cy={EYE_Y - 2} rx={13} ry={15} fill={c.eyeWhite} />
          <Circle cx={82} cy={EYE_Y - 1} r={4.5} fill={c.pupil} />
          <Circle cx={118} cy={EYE_Y - 1} r={4.5} fill={c.pupil} />
        </G>
      );
    default:
      return (
        <G>
          <Ellipse cx={83} cy={EYE_Y} rx={12} ry={14} fill={c.eyeWhite} />
          <Ellipse cx={117} cy={EYE_Y} rx={12} ry={14} fill={c.eyeWhite} />
          <Ellipse cx={85} cy={EYE_Y + 2} rx={6} ry={8} fill={c.pupil} />
          <Ellipse cx={119} cy={EYE_Y + 2} rx={6} ry={8} fill={c.pupil} />
          <Circle cx={88} cy={EYE_Y - 1} r={2.4} fill={c.eyeWhite} />
          <Circle cx={122} cy={EYE_Y - 1} r={2.4} fill={c.eyeWhite} />
        </G>
      );
  }
}

function Mouth({ mood }: { mood: PipMood }) {
  const y = MOUTH_Y;
  switch (mood) {
    case "correct":
    case "celebrate":
      return <Path d={`M88 ${y - 6} Q100 ${y + 16} 112 ${y - 6} Z`} fill={c.eyeWhite} />;
    case "oops":
    case "speak":
      return <Ellipse cx={100} cy={y + 2} rx={6} ry={8} fill={c.eyeWhite} />;
    case "think":
    case "worried":
      return <Path d={`M94 ${y + 3} L108 ${y}`} {...white} strokeWidth={4} />;
    case "sleepy":
    case "curious":
      return <Path d={`M96 ${y + 2} Q100 ${y + 5} 104 ${y + 2}`} {...white} strokeWidth={3.5} />;
    default:
      return <Path d={`M93 ${y - 1} Q100 ${y + 6} 107 ${y - 1}`} {...white} strokeWidth={4} />;
  }
}

const hasCheeks = (m: PipMood) => !["think", "oops", "worried", "read"].includes(m);

export function Mascot({
  mood: moodIn = "idle",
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
  /** Off when the screen draws its own ground shadow. */
  shadow?: boolean;
}) {
  const mood = resolve(moodIn);
  const box = size * 1.4;
  const k = box / 200; // artwork units -> pixels
  const reduced = useReducedMotion();
  const on = !reduced && !still;

  const t = useLoop(LOOP[mood], on);
  const fx = useLoop(1400, on);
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

  const blinks = ["hello", "idle", "think", "listen", "speak", "write", "read", "curious", "worried"].includes(mood);
  useEffect(() => {
    cancelAnimation(blink);
    blink.value = 1;
    if (on && blinks) {
      // Each Pip gets its own rhythm, so several on one screen do not blink in sync.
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
  const lookStyle = useAnimatedStyle(() => ({ transform: [{ translateX: lookX.value * 5 * k }, { translateY: lookY.value * 4 * k }] }));
  const blinkStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));
  const talkStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.3 + 0.7 * talk.value }] }));
  const fxStyle = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * Math.sin(Math.PI * fx.value) }));

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={LABEL[mood]}
      className="items-center justify-center"
      style={{ width: box, height: box }}
    >
      {glow ? <View className="absolute rounded-full bg-brand/15" style={{ width: box, height: box }} /> : null}

      {shadow ? (
        <Layer size={box}>
          <Ellipse cx={100} cy={192} rx={46} ry={5} fill="#000000" opacity={0.1} />
        </Layer>
      ) : null}

      {mood === "write" ? (
        <Layer size={box}>
          <Path d="M112 190 C130 199 146 182 162 191 C172 197 182 188 196 191" stroke={c.ink} strokeWidth={5} strokeLinecap="round" fill="none" />
        </Layer>
      ) : null}

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transformOrigin: pct(100, 186) }, bodyStyle]}>
        <Layer size={box}>
          {/* The drop: body, a darker base, a gloss streak and a highlight dot. */}
          <Path d={BODY} fill={c.ink} />
          <Path d="M44 148 C52 172 74 186 100 186 C126 186 148 172 156 148 C136 170 64 170 44 148 Z" fill={c.shade} />
          <Path d="M62 98 C57 112 57 128 63 140" stroke={c.eyeWhite} strokeOpacity={0.45} strokeWidth={7} strokeLinecap="round" fill="none" />
          <Circle cx={73} cy={84} r={4} fill={c.eyeWhite} opacity={0.55} />
          <Path d={BODY} fill="none" stroke={c.outline} strokeWidth={4} strokeLinejoin="round" />
          {hasCheeks(mood) ? (
            <G opacity={0.75}>
              <Ellipse cx={62} cy={148} rx={9} ry={5} fill={c.cheek} />
              <Ellipse cx={138} cy={148} rx={9} ry={5} fill={c.cheek} />
            </G>
          ) : null}
          {talking ? null : <Mouth mood={mood} />}
          {mood === "listen" ? (
            <G>
              <Path d="M48 120 C48 52 152 52 152 120" stroke={c.pupil} strokeWidth={7} strokeLinecap="round" fill="none" />
              <Rect x={34} y={106} width={20} height={34} rx={9} fill={c.pupil} />
              <Rect x={146} y={106} width={20} height={34} rx={9} fill={c.pupil} />
            </G>
          ) : null}
          {mood === "graduate" ? (
            <G>
              <Path d="M78 42 V56 Q100 66 122 56 V42 Z" fill={c.pupil} />
              <Path d="M58 36 L100 20 L142 36 L100 52 Z" fill={c.pupil} />
              <Path d="M142 36 V60" stroke={c.gold} strokeWidth={3} />
              <Circle cx={142} cy={62} r={4.5} fill={c.gold} />
            </G>
          ) : null}
        </Layer>

        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, lookStyle]}>
          <Layer size={box} style={[{ transformOrigin: pct(100, EYE_Y) }, blinkStyle]}>
            <Eyes mood={mood} />
          </Layer>
        </Animated.View>

        {/* Reading glasses sit over the eyes but don't blink with them. */}
        {mood === "read" ? (
          <Layer size={box}>
            <Circle cx={83} cy={EYE_Y + 1} r={17} stroke={c.pupil} strokeWidth={4} fill="none" />
            <Circle cx={117} cy={EYE_Y + 1} r={17} stroke={c.pupil} strokeWidth={4} fill="none" />
          </Layer>
        ) : null}

        {/* Droplet hands over the eyes (password fields). */}
        {mood === "shy" || mood === "peek" ? (
          <Layer size={box}>
            {mood === "shy" ? <Droplet x={117} y={EYE_Y + 2} r={1.35} /> : null}
            <Droplet x={83} y={EYE_Y + 2} r={1.35} />
          </Layer>
        ) : null}

        {talking ? (
          <Layer size={box} style={[{ transformOrigin: pct(100, MOUTH_Y + 2) }, talkStyle]}>
            <Ellipse cx={100} cy={MOUTH_Y + 2} rx={7} ry={8} fill={c.eyeWhite} />
          </Layer>
        ) : null}

        {mood === "hello" ? (
          <Layer size={box}>
            <Droplet x={174} y={96} />
            <Droplet x={28} y={150} />
          </Layer>
        ) : null}
        {mood === "celebrate" ? (
          <Layer size={box}>
            <Droplet x={24} y={78} />
            <Droplet x={176} y={78} />
          </Layer>
        ) : null}
      </Animated.View>

      <Layer size={box} style={fxStyle}>
        {mood === "think" ? (
          <G>
            <Circle cx={162} cy={62} r={7} fill={c.eyeWhite} stroke={c.outline} strokeWidth={3} />
            <Circle cx={180} cy={38} r={10} fill={c.eyeWhite} stroke={c.outline} strokeWidth={3} />
          </G>
        ) : null}
        {mood === "speak" ? <Path d="M166 116 Q176 132 166 148 M180 104 Q198 132 180 160" stroke={c.ink} strokeWidth={5} strokeLinecap="round" fill="none" /> : null}
        {mood === "correct" ? (
          <Path d="M148 62 L162 76 L188 44" stroke={c.check} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ) : null}
        {mood === "celebrate" ? (
          <G>
            <Rect x={40} y={26} width={10} height={10} rx={2} fill={c.gold} transform="rotate(20 45 31)" />
            <Rect x={150} y={20} width={10} height={10} rx={2} fill={c.pink} transform="rotate(-20 155 25)" />
            <Circle cx={100} cy={6} r={5} fill={c.check} />
          </G>
        ) : null}
        {mood === "oops" ? (
          <G>
            <Circle cx={26} cy={176} r={7} fill={c.ink} />
            <Circle cx={174} cy={172} r={6} fill={c.ink} />
            <Circle cx={44} cy={146} r={4} fill={c.ink} />
            <Circle cx={160} cy={142} r={4.5} fill={c.ink} />
          </G>
        ) : null}
        {mood === "sleepy" ? (
          <Path d="M150 46 H166 L150 62 H166 M172 24 H182 L172 34 H182" stroke={c.sleep} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ) : null}
      </Layer>
    </View>
  );
}
