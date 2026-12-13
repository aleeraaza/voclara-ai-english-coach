// Bun the bunny: the app's mascot (our own artwork, PREMIUM_PLAN.md 1.3). A round,
// milk-white bunny with a Pip-blue scarf, one folded ear and big low-set eyes (the
// "baby face" proportions that read as cute). Drawn with react-native-svg, animated
// with Reanimated:
//   - mood    -> face, ears, paws, props and body motion (a short squash plays when it
//                changes, so Bun visibly reacts to what the user just did)
//   - look    -> where the eyes point (-1..1), e.g. following text as the user types
//   - talking -> the mouth moves while a speech bubble types (see MascotSay)
// The ears are Bun's body language: they perk up to listen or warn, wiggle when happy
// and flop down when sad, sleepy or after a mistake.
// Every screen renders the mascot through this component, so a future Rive version can
// replace this file without touching the screens. Bun never sits beside band scores.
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

/** Bun's moods (see the table in PREMIUM_PLAN.md 1.3). */
type BunMood =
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
  | "sad"
  | "warn"
  | "curious"
  | "shy"
  | "peek";

/** Older names that screens still use; each maps onto a mood. */
type LegacyMood = "wave" | "fire";

export type MascotMood = BunMood | LegacyMood;
export type MascotLook = { x: number; y: number };

const ALIAS: Record<LegacyMood, BunMood> = { wave: "hello", fire: "celebrate" };
const resolve = (m: MascotMood): BunMood => (m in ALIAS ? ALIAS[m as LegacyMood] : (m as BunMood));

/** Every mood, for the mascot lab. */
export const MASCOT_MOODS: BunMood[] = [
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
  "sad",
  "warn",
  "curious",
  "shy",
  "peek",
];

const LABEL: Record<BunMood, string> = {
  hello: "Bun the bunny waving hello",
  idle: "Bun the bunny",
  think: "Bun thinking",
  listen: "Bun listening with headphones",
  speak: "Bun speaking",
  write: "Bun writing",
  read: "Bun reading",
  correct: "Bun cheering a right answer",
  oops: "Bun saying oops",
  celebrate: "Bun celebrating",
  sleepy: "Bun sleeping",
  graduate: "Bun in a graduation cap",
  worried: "Bun looking worried",
  sad: "Bun looking sad",
  warn: "Bun on alert",
  curious: "Bun watching you type",
  shy: "Bun covering its eyes",
  peek: "Bun peeking",
};

/** Loop length per mood (ms). */
const LOOP: Record<BunMood, number> = {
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
  sad: 3600,
  warn: 1500,
  curious: 2600,
  shy: 2400,
  peek: 2400,
};

/** Default gaze per mood when the screen doesn't steer it. */
const GAZE: Partial<Record<BunMood, MascotLook>> = {
  think: { x: 0.6, y: -0.8 },
  write: { x: 0, y: 0.8 },
  read: { x: 0, y: 0.8 },
};

/**
 * Ear pose per mood: how far each ear tips outwards (degrees; negative perks them up and
 * in) and how much it wiggles (degrees) over the loop.
 */
const EARS: Record<BunMood, { tip: number; wiggle: number }> = {
  hello: { tip: 4, wiggle: 6 },
  idle: { tip: 0, wiggle: 2 },
  think: { tip: 10, wiggle: 2 },
  listen: { tip: -6, wiggle: 3 },
  speak: { tip: 0, wiggle: 3 },
  write: { tip: 6, wiggle: 1 },
  read: { tip: 8, wiggle: 1 },
  correct: { tip: 0, wiggle: 10 },
  oops: { tip: 50, wiggle: 4 },
  celebrate: { tip: -4, wiggle: 12 },
  sleepy: { tip: 62, wiggle: 2 },
  graduate: { tip: 14, wiggle: 2 },
  worried: { tip: 22, wiggle: 3 },
  sad: { tip: 70, wiggle: 1 },
  warn: { tip: -8, wiggle: 0 },
  curious: { tip: -4, wiggle: 3 },
  shy: { tip: 30, wiggle: 2 },
  peek: { tip: 18, wiggle: 2 },
};

/** Body pose for a mood at loop time t (0..1). Runs on the UI thread. */
function pose(mood: BunMood, t: number) {
  "worklet";
  const s = Math.sin(2 * Math.PI * t);
  const up = Math.sin(Math.PI * t); // 0 -> 1 -> 0, for hops
  let tx = 0;
  let ty = 0;
  let rot = 0;
  let sx = 1 + 0.025 * s; // gentle breathing by default
  let sy = 1 - 0.025 * s;
  switch (mood) {
    case "hello":
      rot = 5 * s;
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
      rot = 4 + 2 * s;
      break;
    case "read":
      tx = 2 * s;
      break;
    case "correct": {
      // A quick hop, then rest for the second half of the loop.
      const h = t < 0.5 ? Math.sin(Math.PI * t * 2) : 0;
      ty = -22 * h;
      sx = 1 - 0.06 * h;
      sy = 1 + 0.06 * h;
      break;
    }
    case "celebrate":
      ty = -24 * up;
      sy = 0.93 + 0.1 * up;
      sx = 1.07 - 0.08 * up;
      break;
    case "oops": {
      // A little head shake that settles.
      const k = t < 0.4 ? Math.sin((t / 0.4) * 3 * Math.PI) * (1 - t / 0.4) : 0;
      rot = 9 * k;
      break;
    }
    case "warn": {
      const h = t < 0.3 ? Math.sin((Math.PI * t) / 0.3) : 0;
      ty = -10 * h;
      break;
    }
    case "sad":
      ty = 3 + 2 * s;
      sx = 1.02;
      sy = 0.97 + 0.01 * s;
      break;
    case "sleepy":
      sx = 1 + 0.04 * s;
      sy = 1 - 0.04 * s;
      break;
    case "worried":
      tx = 2 * s;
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
const EYE_Y = 122;
const EYE_L = 76;
const EYE_R = 124;
const MOUTH_Y = 140;
const HEAD = "M100 50 C146 50 170 80 170 116 C170 150 140 168 100 168 C60 168 30 150 30 116 C30 80 54 50 100 50 Z";
const OUT = 7; // outline width
const line = { fill: "none", stroke: c.ink, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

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

/** One shape drawn twice: a soft outline underneath, then the fill. */
function Outlined({ d, fill = c.fur }: { d: string; fill?: string }) {
  return (
    <G>
      <Path d={d} fill={c.outline} stroke={c.outline} strokeWidth={OUT} strokeLinejoin="round" />
      <Path d={d} fill={fill} />
    </G>
  );
}

const oval = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy} A${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;

/** A round paw with a pink pad and two toe lines. */
function Paw({ x, y, r = 1 }: { x: number; y: number; r?: number }) {
  const toe = { stroke: c.outline, strokeWidth: 2.5, strokeLinecap: "round" as const };
  return (
    <G>
      <Outlined d={oval(x, y, 11 * r, 10.5 * r)} />
      <Ellipse cx={x} cy={y + 2.5 * r} rx={4.5 * r} ry={3.5 * r} fill={c.earInner} />
      <Path d={`M${x - 3.5 * r} ${y - 10 * r} L${x - 3.5 * r} ${y - 5.5 * r} M${x + 3.5 * r} ${y - 10 * r} L${x + 3.5 * r} ${y - 5.5 * r}`} {...toe} />
    </G>
  );
}

/** A raised arm: drawn behind the head, so only the part outside it shows. */
function Arm({ from, to }: { from: [number, number]; to: [number, number] }) {
  const d = `M${from[0]} ${from[1]} Q${(from[0] + to[0]) / 2 + (to[0] < 100 ? -10 : 10)} ${(from[1] + to[1]) / 2} ${to[0]} ${to[1]}`;
  return (
    <G>
      <Path d={d} stroke={c.outline} strokeWidth={22 + OUT} strokeLinecap="round" fill="none" />
      <Path d={d} stroke={c.fur} strokeWidth={22} strokeLinecap="round" fill="none" />
    </G>
  );
}

// The left ear stands straight; the right ear has Bun's signature fold at the tip.
const EAR_L = "M66 70 C52 46 52 14 68 6 C84 -1 94 24 92 66 Z";
const EAR_L_IN = "M70 62 C62 44 62 22 70 16 C78 12 84 30 83 60 Z";
const EAR_R = "M108 66 C104 38 110 12 128 8 C146 4 164 16 164 34 C164 44 154 46 150 38 C147 33 143 34 142 42 C142 54 140 62 134 72 Z";
const EAR_R_IN = "M117 62 C115 40 119 22 129 18 C136 16 140 22 138 32 C137 44 134 54 129 64 Z";

function Ear({ side }: { side: "left" | "right" }) {
  return side === "left" ? (
    <G>
      <Outlined d={EAR_L} />
      <Path d={EAR_L_IN} fill={c.earInner} />
    </G>
  ) : (
    <G>
      <Outlined d={EAR_R} />
      <Path d={EAR_R_IN} fill={c.earInner} />
      <Path d="M141 40 C143 28 150 24 158 28" stroke={c.outline} strokeWidth={3} strokeLinecap="round" fill="none" />
    </G>
  );
}

function Eyes({ mood }: { mood: BunMood }) {
  const both = (f: (x: number, s: number) => ReactNode) => (
    <G>
      {f(EYE_L, 1)}
      {f(EYE_R, -1)}
    </G>
  );
  const y = EYE_Y;
  switch (mood) {
    case "correct":
    case "celebrate":
    case "graduate":
      return both((x) => <Path key={x} d={`M${x - 10} ${y + 3} Q${x} ${y - 12} ${x + 10} ${y + 3}`} {...line} strokeWidth={5.5} />);
    case "sleepy":
      return both((x) => <Path key={x} d={`M${x - 10} ${y} Q${x} ${y + 9} ${x + 10} ${y}`} {...line} strokeWidth={5} />);
    case "oops":
      return both((x, s) => (
        <Path key={x} d={`M${x - 8 * s} ${y - 8} L${x + 8 * s} ${y} L${x - 8 * s} ${y + 8}`} {...line} strokeWidth={5} />
      ));
    case "sad":
      return both((x, s) => (
        <G key={x}>
          <Path
            d={`M${x - 11} ${y - (s > 0 ? 0 : 3)} L${x + 11} ${y - (s > 0 ? 3 : 0)} Q${x + 11} ${y + 12} ${x} ${y + 12} Q${x - 11} ${y + 12} ${x - 11} ${y - (s > 0 ? 0 : 3)} Z`}
            fill={c.ink}
          />
          <Circle cx={x + 3} cy={y + 4} r={2.6} fill={c.eyeWhite} />
        </G>
      ));
    case "warn":
      return both((x) => (
        <G key={x}>
          <Circle cx={x} cy={y} r={13} fill={c.eyeWhite} stroke={c.ink} strokeWidth={3.5} />
          <Circle cx={x} cy={y} r={5.5} fill={c.ink} />
        </G>
      ));
    default:
      return both((x) => (
        <G key={x}>
          <Ellipse cx={x} cy={y} rx={11} ry={12} fill={c.ink} />
          <Circle cx={x + 3.5} cy={y - 4} r={4.6} fill={c.eyeWhite} />
          <Circle cx={x - 4} cy={y + 4.5} r={2} fill={c.eyeWhite} />
        </G>
      ));
  }
}

function Brows({ mood }: { mood: BunMood }) {
  const y = EYE_Y - 22;
  const p = { ...line, strokeWidth: 4.5 };
  switch (mood) {
    case "worried":
    case "sad":
      return <Path d={`M${EYE_L - 10} ${y + 2} L${EYE_L + 7} ${y - 5} M${EYE_R + 10} ${y + 2} L${EYE_R - 7} ${y - 5}`} {...p} />;
    case "warn":
      return <Path d={`M${EYE_L - 10} ${y - 4} L${EYE_L + 7} ${y - 7} M${EYE_R + 10} ${y - 4} L${EYE_R - 7} ${y - 7}`} {...p} />;
    case "think":
      return <Path d={`M${EYE_L - 9} ${y} L${EYE_L + 8} ${y} M${EYE_R - 9} ${y - 5} L${EYE_R + 8} ${y - 10}`} {...p} />;
    default:
      return null;
  }
}

function Mouth({ mood }: { mood: BunMood }) {
  const y = MOUTH_Y;
  const p = { ...line, strokeWidth: 4 };
  switch (mood) {
    case "correct":
    case "celebrate":
    case "hello":
      return (
        <G>
          <Path d={`M89 ${y} Q100 ${y + 17} 111 ${y} Z`} fill={c.mouth} />
          <Path d={`M94 ${y + 8} Q100 ${y + 5} 106 ${y + 8} Q100 ${y + 13} 94 ${y + 8} Z`} fill={c.tongue} />
        </G>
      );
    case "oops":
    case "speak":
      return <Ellipse cx={100} cy={y + 5} rx={5.5} ry={6.5} fill={c.mouth} />;
    case "sad":
      return <Path d={`M92 ${y + 7} Q100 ${y - 1} 108 ${y + 7}`} {...p} />;
    case "worried":
      return <Path d={`M89 ${y + 4} q2.75 -4 5.5 0 t5.5 0 t5.5 0 t5.5 0`} {...p} />;
    case "warn":
      return <Path d={`M94 ${y + 4} L106 ${y + 4}`} {...p} />;
    case "think":
      return <Path d={`M94 ${y + 4} Q101 ${y + 8} 108 ${y + 1}`} {...p} />;
    case "sleepy":
    case "curious":
    case "read":
    case "write":
      return <Path d={`M95 ${y + 2} Q100 ${y + 6} 105 ${y + 2}`} {...p} />;
    default:
      // The bunny "w".
      return <Path d={`M90 ${y + 1} Q95 ${y + 8} 100 ${y + 2} Q105 ${y + 8} 110 ${y + 1}`} {...p} />;
  }
}

const hasCheeks = (m: BunMood) => !["oops", "worried", "sad", "read", "warn"].includes(m);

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
  const earTip = useSharedValue(EARS[mood].tip);

  // A quick squash-pop whenever the mood changes, so a reaction is noticeable.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (on) pop.value = withSequence(withTiming(0.88, { duration: 90 }), withSpring(1, { damping: 6, stiffness: 220 }));
  }, [mood, on, pop]);

  // The ears swing to their new pose with a soft spring.
  useEffect(() => {
    const to = EARS[mood].tip;
    earTip.value = on ? withSpring(to, { damping: 9, stiffness: 120 }) : to;
  }, [mood, on, earTip]);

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
      // Each Bun gets its own rhythm, so several on one screen do not blink in sync.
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

  const wiggle = EARS[mood].wiggle;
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
  // The two ears swing a little out of step, which reads as alive.
  const earL = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-(earTip.value + wiggle * Math.sin(2 * Math.PI * t.value))}deg` }],
  }));
  const earR = useAnimatedStyle(() => ({
    transform: [{ rotate: `${earTip.value + wiggle * Math.sin(2 * Math.PI * t.value + 0.9)}deg` }],
  }));
  const lookStyle = useAnimatedStyle(() => ({ transform: [{ translateX: lookX.value * 5 * k }, { translateY: lookY.value * 4 * k }] }));
  const blinkStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));
  const talkStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.3 + 0.7 * talk.value }] }));
  const fxStyle = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * Math.sin(Math.PI * fx.value) }));

  const pawsUp = mood === "celebrate";
  const pawsOnEyes = mood === "shy" || mood === "peek";
  const holding = mood === "read" || mood === "write";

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
          <Ellipse cx={100} cy={194} rx={44} ry={5} fill="#000000" opacity={0.1} />
        </Layer>
      ) : null}

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transformOrigin: pct(100, 188) }, bodyStyle]}>
        {/* Ears sit behind the head, each pivoting at its base. */}
        <Layer size={box} style={[{ transformOrigin: pct(78, 68) }, earL]}>
          <Ear side="left" />
        </Layer>
        <Layer size={box} style={[{ transformOrigin: pct(122, 68) }, earR]}>
          <Ear side="right" />
        </Layer>

        <Layer size={box}>
          {/* Cotton tail, body, feet, then the round head on top. */}
          <Outlined d={oval(140, 176, 10, 9)} />
          <Outlined d={oval(100, 168, 34, 22)} />
          <Outlined d={oval(82, 186, 12, 7)} />
          <Outlined d={oval(118, 186, 12, 7)} />
          <Ellipse cx={100} cy={174} rx={18} ry={11} fill={c.belly} />
          {pawsUp ? (
            <G>
              <Arm from={[78, 160]} to={[30, 88]} />
              <Arm from={[122, 160]} to={[170, 88]} />
            </G>
          ) : null}
          {mood === "hello" ? <Arm from={[128, 162]} to={[180, 128]} /> : null}
          <Outlined d={HEAD} />
          {/* A soft tuft of fur on the crown. */}
          <Path d="M86 58 C84 46 92 42 96 50 C97 38 108 38 106 50 C112 42 120 48 114 58" fill={c.fur} stroke={c.outline} strokeWidth={4.5} strokeLinejoin="round" strokeLinecap="round" />
          <Path d="M84 55 L116 55 L114 62 L86 62 Z" fill={c.fur} />
          {/* The Pip-blue scarf, knotted at the side with two short tails. */}
          <G>
            <Path d="M146 166 L156 186 L146 188 Z" fill={c.accent} stroke={c.accentDark} strokeWidth={3} strokeLinejoin="round" />
            <Path d="M146 164 L164 172 L158 180 Z" fill={c.accent} stroke={c.accentDark} strokeWidth={3} strokeLinejoin="round" />
            <Path d="M54 152 Q100 172 146 152 Q150 160 146 167 Q100 188 54 167 Q50 160 54 152 Z" fill={c.accent} stroke={c.accentDark} strokeWidth={3} strokeLinejoin="round" />
            <Path d="M60 160 Q100 178 140 160" stroke={c.accentDark} strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.5} />
            <Circle cx={146} cy={164} r={6.5} fill={c.accentDark} />
          </G>
          {hasCheeks(mood) ? (
            <G opacity={0.85}>
              <Ellipse cx={52} cy={138} rx={12} ry={7} fill={c.cheek} />
              <Ellipse cx={148} cy={138} rx={12} ry={7} fill={c.cheek} />
            </G>
          ) : null}
          <Brows mood={mood} />
          {/* Nose: a tiny pink heart. */}
          <Path d="M94 131 C94 127 99 127 100 130 C101 127 106 127 106 131 C106 134 102 136 100 138 C98 136 94 134 94 131 Z" fill={c.nose} />
          {talking ? null : <Mouth mood={mood} />}

          {/* Paws: resting on the belly, raised, holding something, or over the eyes. */}
          {pawsUp ? (
            <G>
              <Paw x={30} y={88} />
              <Paw x={170} y={88} />
            </G>
          ) : mood === "hello" ? (
            <G>
              <Paw x={80} y={162} />
              <Paw x={180} y={126} />
            </G>
          ) : pawsOnEyes || holding ? null : (
            <G>
              <Paw x={80} y={162} />
              <Paw x={120} y={162} />
            </G>
          )}

          {mood === "listen" ? (
            <G>
              <Path d="M36 118 C36 40 164 40 164 118" stroke={c.accent} strokeWidth={9} strokeLinecap="round" fill="none" />
              <Rect x={22} y={100} width={24} height={40} rx={12} fill={c.accent} />
              <Rect x={154} y={100} width={24} height={40} rx={12} fill={c.accent} />
              <Rect x={28} y={108} width={8} height={24} rx={4} fill={c.accentDark} />
              <Rect x={164} y={108} width={8} height={24} rx={4} fill={c.accentDark} />
            </G>
          ) : null}
          {mood === "graduate" ? (
            <G>
              <Path d="M76 50 V62 Q100 72 124 62 V50 Z" fill={c.accentDark} />
              <Path d="M54 44 L100 26 L146 44 L100 62 Z" fill={c.accent} />
              <Circle cx={100} cy={44} r={4} fill={c.accentDark} />
              <Path d="M100 44 L138 48 V70" stroke={c.gold} strokeWidth={3.5} strokeLinecap="round" fill="none" />
              <Rect x={133} y={68} width={10} height={12} rx={3} fill={c.gold} />
            </G>
          ) : null}
          {mood === "read" ? (
            <G>
              <Path d="M58 148 L100 156 L142 148 L142 184 L100 192 L58 184 Z" fill={c.accent} stroke={c.accentDark} strokeWidth={3} strokeLinejoin="round" />
              <Path d="M64 152 L98 158 L98 186 L64 180 Z M136 152 L102 158 L102 186 L136 180 Z" fill={c.eyeWhite} />
              <Paw x={56} y={166} r={0.9} />
              <Paw x={144} y={166} r={0.9} />
            </G>
          ) : null}
          {mood === "write" ? (
            <G>
              <G transform="rotate(30 140 150)">
                <Rect x={134} y={110} width={12} height={44} rx={2} fill={c.gold} />
                <Rect x={134} y={106} width={12} height={8} rx={2} fill={c.cheek} />
                <Path d="M134 154 L140 166 L146 154 Z" fill="#F6D7B0" />
                <Path d="M138.4 162.5 L140 166 L141.6 162.5 Z" fill={c.ink} />
              </G>
              <Paw x={80} y={162} />
              <Paw x={132} y={156} />
            </G>
          ) : null}
        </Layer>

        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, lookStyle]}>
          <Layer size={box} style={[{ transformOrigin: pct(100, EYE_Y) }, blinkStyle]}>
            <Eyes mood={mood} />
          </Layer>
        </Animated.View>

        {/* Paws over the eyes (password fields). */}
        {pawsOnEyes ? (
          <Layer size={box}>
            <Arm from={[84, 166]} to={[EYE_L + 2, EYE_Y + 10]} />
            <Paw x={EYE_L} y={EYE_Y + 2} r={1.35} />
            {mood === "shy" ? (
              <G>
                <Arm from={[116, 166]} to={[EYE_R - 2, EYE_Y + 10]} />
                <Paw x={EYE_R} y={EYE_Y + 2} r={1.35} />
              </G>
            ) : (
              <Paw x={120} y={162} />
            )}
          </Layer>
        ) : null}

        {talking ? (
          <Layer size={box} style={[{ transformOrigin: pct(100, MOUTH_Y + 5) }, talkStyle]}>
            <Ellipse cx={100} cy={MOUTH_Y + 5} rx={6} ry={7} fill={c.mouth} />
          </Layer>
        ) : null}
      </Animated.View>

      <Layer size={box} style={fxStyle}>
        {mood === "think" ? (
          <G>
            <Circle cx={166} cy={66} r={6} fill={c.sleep} />
            <Circle cx={180} cy={48} r={8} fill={c.sleep} />
            <Circle cx={190} cy={26} r={10} fill={c.sleep} />
          </G>
        ) : null}
        {mood === "speak" ? <Path d="M168 116 Q178 132 168 148 M182 104 Q198 132 182 160" stroke={c.accent} strokeWidth={5} strokeLinecap="round" fill="none" /> : null}
        {mood === "hello" ? <Path d="M180 100 Q188 104 188 110 M184 88 Q196 96 196 110" stroke={c.sleep} strokeWidth={4} strokeLinecap="round" fill="none" /> : null}
        {mood === "correct" ? (
          <Path d="M152 62 L166 76 L190 46" stroke={c.check} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ) : null}
        {mood === "celebrate" ? (
          <G>
            <Rect x={20} y={30} width={10} height={10} rx={2} fill={c.gold} transform="rotate(20 25 35)" />
            <Rect x={168} y={26} width={10} height={10} rx={2} fill={c.pink} transform="rotate(-20 173 31)" />
            <Circle cx={100} cy={10} r={5} fill={c.check} />
            <Circle cx={182} cy={150} r={4} fill={c.accent} />
            <Circle cx={18} cy={150} r={4} fill={c.pink} />
          </G>
        ) : null}
        {mood === "oops" ? <Path d="M170 26 L182 16 M176 40 L192 40 M160 16 L162 4" stroke={c.danger} strokeWidth={5} strokeLinecap="round" fill="none" /> : null}
        {mood === "worried" ? <Path d="M152 78 Q144 92 152 96 Q160 92 152 78 Z" fill={c.drop} /> : null}
        {mood === "sad" ? <Path d="M68 134 Q62 146 68 150 Q74 146 68 134 Z" fill={c.drop} /> : null}
        {mood === "warn" ? (
          <G>
            <Circle cx={182} cy={74} r={16} fill={c.gold} />
            <Path d="M182 63 L182 77" stroke={c.warnInk} strokeWidth={5} strokeLinecap="round" />
            <Circle cx={182} cy={85} r={3} fill={c.warnInk} />
          </G>
        ) : null}
        {mood === "sleepy" ? (
          <Path d="M152 50 H168 L152 66 H168 M174 26 H186 L174 38 H186" stroke={c.sleep} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ) : null}
      </Layer>
    </View>
  );
}
