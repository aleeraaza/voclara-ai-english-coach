// Bun the bunny: the app's mascot (our own artwork, PREMIUM_PLAN.md 1.3). A round,
// milk-white bunny with a Pip-blue "9 Bands" headband, one folded ear, short mitten paws
// (no arms) and big low-set eyes (the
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
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Path,
  Rect,
  Text as SvgText,
  TextPath,
} from "react-native-svg";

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
const resolve = (m: MascotMood): BunMood =>
  m in ALIAS ? ALIAS[m as LegacyMood] : (m as BunMood);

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
  shy: "Bun with eyes shut",
  peek: "Bun winking",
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
const HEAD =
  "M100 50 C146 50 170 80 170 116 C170 150 140 168 100 168 C60 168 30 150 30 116 C30 80 54 50 100 50 Z";
const OUT = 7; // outline width
const line = {
  fill: "none",
  stroke: c.ink,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function useLoop(ms: number, on: boolean): SharedValue<number> {
  const v = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(v);
    v.value = 0;
    if (on)
      v.value = withRepeat(
        withTiming(1, { duration: ms, easing: Easing.linear }),
        -1,
        false,
      );
    return () => cancelAnimation(v);
  }, [ms, on, v]);
  return v;
}

function Layer({
  size,
  children,
  style,
}: {
  size: number;
  children: ReactNode;
  style?: object;
}) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, style]}
    >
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
      <Path
        d={d}
        fill={c.outline}
        stroke={c.outline}
        strokeWidth={OUT}
        strokeLinejoin="round"
      />
      <Path d={d} fill={fill} />
    </G>
  );
}

const oval = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy} A${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;

/** A round paw with a pink pad and two toe lines. */
function Paw({
  x,
  y,
  r = 1,
  rot = 0,
}: {
  x: number;
  y: number;
  r?: number;
  rot?: number;
}) {
  const toe = {
    stroke: c.outline,
    strokeWidth: 2.5,
    strokeLinecap: "round" as const,
  };
  return (
    <G transform={rot ? `rotate(${rot} ${x} ${y})` : undefined}>
      <Outlined d={oval(x, y, 11 * r, 10.5 * r)} />
      <Ellipse
        cx={x}
        cy={y + 2.5 * r}
        rx={4.5 * r}
        ry={3.5 * r}
        fill={c.earInner}
      />
      <Path
        d={`M${x - 3.5 * r} ${y - 10 * r} L${x - 3.5 * r} ${y - 5.5 * r} M${x + 3.5 * r} ${y - 10 * r} L${x + 3.5 * r} ${y - 5.5 * r}`}
        {...toe}
      />
    </G>
  );
}

/**
 * The Pip-blue headband with "9 Bands" on it. It is clipped to the head so it seems to
 * wrap round it. `id` keeps each mascot's clip and text path apart on a shared web page.
 */
function Headband({
  id,
  head,
  top,
  bottom,
  text,
}: {
  id: string;
  head: string;
  top: string;
  bottom: string;
  text: { d: string; offset: string; size: number };
}) {
  // `bottom` runs the other way (right to left), so the two edges close into the band.
  const reversed = bottom.replace(
    /^M(\S+) (\S+) Q(\S+) (\S+) (\S+) (\S+)$/,
    "M$5 $6 Q$3 $4 $1 $2",
  );
  return (
    <G>
      <Defs>
        <ClipPath id={`${id}c`}>
          <Path d={head} />
        </ClipPath>
        <Path id={`${id}t`} d={text.d} />
      </Defs>
      <G clipPath={`url(#${id}c)`}>
        <Path d={`${top} L${reversed.slice(1)} Z`} fill={c.accent} />
        <Path
          d={`${top} ${bottom}`}
          stroke={c.accentDark}
          strokeWidth={3}
          fill="none"
        />
      </G>
      <SvgText
        fill={c.eyeWhite}
        fontFamily="Outfit_700Bold"
        fontWeight="700"
        fontSize={text.size}
        letterSpacing={0.4}
        textAnchor="middle"
      >
        <TextPath href={`#${id}t`} startOffset={text.offset}>
          9 Bands
        </TextPath>
      </SvgText>
    </G>
  );
}

// The left ear stands straight; the right ear has Bun's signature fold at the tip.
const EAR_L = "M66 70 C52 46 52 14 68 6 C84 -1 94 24 92 66 Z";
const EAR_L_IN = "M70 62 C62 44 62 22 70 16 C78 12 84 30 83 60 Z";
const EAR_R =
  "M108 66 C104 38 110 12 128 8 C146 4 164 16 164 34 C164 44 154 46 150 38 C147 33 143 34 142 42 C142 54 140 62 134 72 Z";
const EAR_R_IN =
  "M117 62 C115 40 119 22 129 18 C136 16 140 22 138 32 C137 44 134 54 129 64 Z";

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
      <Path
        d="M141 40 C143 28 150 24 158 28"
        stroke={c.outline}
        strokeWidth={3}
        strokeLinecap="round"
        fill="none"
      />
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
      return both((x) => (
        <Path
          key={x}
          d={`M${x - 10} ${y + 3} Q${x} ${y - 12} ${x + 10} ${y + 3}`}
          {...line}
          strokeWidth={5.5}
        />
      ));
    case "sleepy":
      return both((x) => (
        <Path
          key={x}
          d={`M${x - 10} ${y} Q${x} ${y + 9} ${x + 10} ${y}`}
          {...line}
          strokeWidth={5}
        />
      ));
    case "shy":
      return both((x) => (
        <Path
          key={x}
          d={`M${x - 10} ${y + 2} Q${x} ${y - 7} ${x + 10} ${y + 2}`}
          {...line}
          strokeWidth={5}
        />
      ));
    case "peek":
      // A wink: one eye shut, one peeking.
      return (
        <G>
          <Path
            d={`M${EYE_L - 10} ${y + 2} Q${EYE_L} ${y - 7} ${EYE_L + 10} ${y + 2}`}
            {...line}
            strokeWidth={5}
          />
          <Ellipse cx={EYE_R} cy={y} rx={11} ry={12} fill={c.ink} />
          <Circle cx={EYE_R + 3.5} cy={y - 4} r={4.6} fill={c.eyeWhite} />
          <Circle cx={EYE_R - 4} cy={y + 4.5} r={2} fill={c.eyeWhite} />
        </G>
      );
    case "oops":
      return both((x, s) => (
        <Path
          key={x}
          d={`M${x - 8 * s} ${y - 8} L${x + 8 * s} ${y} L${x - 8 * s} ${y + 8}`}
          {...line}
          strokeWidth={5}
        />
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
          <Circle
            cx={x}
            cy={y}
            r={13}
            fill={c.eyeWhite}
            stroke={c.ink}
            strokeWidth={3.5}
          />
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
  const y = EYE_Y - 20; // just under the headband
  const p = { ...line, strokeWidth: 4.5 };
  switch (mood) {
    case "worried":
    case "sad":
      return (
        <Path
          d={`M${EYE_L - 10} ${y + 2} L${EYE_L + 7} ${y - 4} M${EYE_R + 10} ${y + 2} L${EYE_R - 7} ${y - 4}`}
          {...p}
        />
      );
    case "warn":
      return (
        <Path
          d={`M${EYE_L - 10} ${y - 3} L${EYE_L + 7} ${y - 5} M${EYE_R + 10} ${y - 3} L${EYE_R - 7} ${y - 5}`}
          {...p}
        />
      );
    case "think":
      return (
        <Path
          d={`M${EYE_L - 9} ${y} L${EYE_L + 8} ${y} M${EYE_R - 9} ${y - 3} L${EYE_R + 8} ${y - 7}`}
          {...p}
        />
      );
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
          <Path
            d={`M94 ${y + 8} Q100 ${y + 5} 106 ${y + 8} Q100 ${y + 13} 94 ${y + 8} Z`}
            fill={c.tongue}
          />
        </G>
      );
    case "oops":
    case "speak":
      return <Ellipse cx={100} cy={y + 5} rx={5.5} ry={6.5} fill={c.mouth} />;
    case "sad":
      return <Path d={`M92 ${y + 7} Q100 ${y - 1} 108 ${y + 7}`} {...p} />;
    case "worried":
      return (
        <Path d={`M89 ${y + 4} q2.75 -4 5.5 0 t5.5 0 t5.5 0 t5.5 0`} {...p} />
      );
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
      return (
        <Path
          d={`M90 ${y + 1} Q95 ${y + 8} 100 ${y + 2} Q105 ${y + 8} 110 ${y + 1}`}
          {...p}
        />
      );
  }
}

const hasCheeks = (m: BunMood) =>
  !["oops", "worried", "sad", "read", "warn"].includes(m);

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
  const uid = `bun${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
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
    if (on)
      pop.value = withSequence(
        withTiming(0.88, { duration: 90 }),
        withSpring(1, { damping: 6, stiffness: 220 }),
      );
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

  const blinks = [
    "hello",
    "idle",
    "think",
    "listen",
    "speak",
    "write",
    "read",
    "curious",
    "worried",
  ].includes(mood);
  useEffect(() => {
    cancelAnimation(blink);
    blink.value = 1;
    if (on && blinks) {
      // Each Bun gets its own rhythm, so several on one screen do not blink in sync.
      const gap = 2600 + Math.random() * 2200;
      blink.value = withRepeat(
        withSequence(
          withDelay(gap, withTiming(0.1, { duration: 80 })),
          withTiming(1, { duration: 100 }),
        ),
        -1,
      );
    }
    return () => cancelAnimation(blink);
  }, [blink, blinks, on]);

  useEffect(() => {
    cancelAnimation(talk);
    talk.value = 0;
    if (talking && on)
      talk.value = withRepeat(withTiming(1, { duration: 130 }), -1, true);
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
    transform: [
      {
        rotate: `${-(earTip.value + wiggle * Math.sin(2 * Math.PI * t.value))}deg`,
      },
    ],
  }));
  const earR = useAnimatedStyle(() => ({
    transform: [
      {
        rotate: `${earTip.value + wiggle * Math.sin(2 * Math.PI * t.value + 0.9)}deg`,
      },
    ],
  }));
  const lookStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: lookX.value * 5 * k },
      { translateY: lookY.value * 4 * k },
    ],
  }));
  const blinkStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: blink.value }],
  }));
  const talkStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: 0.3 + 0.7 * talk.value }],
  }));
  const fxStyle = useAnimatedStyle(() => ({
    opacity: 0.55 + 0.45 * Math.sin(Math.PI * fx.value),
  }));

  const pawsUp = mood === "celebrate";
  const shy = mood === "shy" || mood === "peek";
  const holding = mood === "read" || mood === "write";

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={LABEL[mood]}
      className="items-center justify-center"
      style={{ width: box, height: box }}
    >
      {glow ? (
        <View
          className="absolute rounded-full bg-brand/15"
          style={{ width: box, height: box }}
        />
      ) : null}

      {shadow ? (
        <Layer size={box}>
          <Ellipse
            cx={100}
            cy={194}
            rx={44}
            ry={5}
            fill="#000000"
            opacity={0.1}
          />
        </Layer>
      ) : null}

      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { transformOrigin: pct(100, 188) },
          bodyStyle,
        ]}
      >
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
          <Outlined d={HEAD} />
          {/* A soft tuft of fur on the crown. */}
          <Path
            d="M86 58 C84 46 92 42 96 50 C97 38 108 38 106 50 C112 42 120 48 114 58"
            fill={c.fur}
            stroke={c.outline}
            strokeWidth={4.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <Path d="M84 55 L116 55 L114 62 L86 62 Z" fill={c.fur} />
          {/* The "9 Bands" headband; it comes off for the headphones. */}
          {mood === "listen" ? null : (
            <Headband
              id={uid}
              head={HEAD}
              top="M10 56 Q100 88 190 56"
              bottom="M10 78 Q100 110 190 78"
              text={{ d: "M28 75 Q100 101 172 75", offset: "50%", size: 13 }}
            />
          )}
          {shy ? (
            <G>
              <Ellipse cx={54} cy={138} rx={16} ry={9} fill={c.cheek} />
              <Ellipse cx={146} cy={138} rx={16} ry={9} fill={c.cheek} />
              <Path
                d="M46 134 L50 140 M54 134 L58 140 M142 134 L146 140 M150 134 L154 140"
                stroke={c.nose}
                strokeWidth={2.5}
                strokeLinecap="round"
              />
            </G>
          ) : hasCheeks(mood) ? (
            <G opacity={0.85}>
              <Ellipse cx={52} cy={138} rx={12} ry={7} fill={c.cheek} />
              <Ellipse cx={148} cy={138} rx={12} ry={7} fill={c.cheek} />
            </G>
          ) : null}
          <Brows mood={mood} />
          {/* Nose: a tiny pink heart. */}
          <Path
            d="M94 131 C94 127 99 127 100 130 C101 127 106 127 106 131 C106 134 102 136 100 138 C98 136 94 134 94 131 Z"
            fill={c.nose}
          />
          {talking ? null : <Mouth mood={mood} />}

          {/* Short mitten paws (no arms): resting, raised on the edge of the head, or holding something. */}
          {pawsUp ? (
            <G>
              <Paw x={34} y={118} r={1.05} rot={-20} />
              <Paw x={166} y={118} r={1.05} rot={20} />
            </G>
          ) : mood === "hello" ? (
            <G>
              <Paw x={80} y={162} />
              <Paw x={168} y={128} r={1.05} rot={18} />
            </G>
          ) : holding ? null : (
            <G>
              <Paw x={80} y={162} />
              <Paw x={120} y={162} />
            </G>
          )}

          {mood === "listen" ? (
            <G>
              <Path
                d="M36 118 C36 40 164 40 164 118"
                stroke={c.accent}
                strokeWidth={9}
                strokeLinecap="round"
                fill="none"
              />
              <Rect
                x={22}
                y={100}
                width={24}
                height={40}
                rx={12}
                fill={c.accent}
              />
              <Rect
                x={154}
                y={100}
                width={24}
                height={40}
                rx={12}
                fill={c.accent}
              />
              <Rect
                x={28}
                y={108}
                width={8}
                height={24}
                rx={4}
                fill={c.accentDark}
              />
              <Rect
                x={164}
                y={108}
                width={8}
                height={24}
                rx={4}
                fill={c.accentDark}
              />
            </G>
          ) : null}
          {mood === "graduate" ? (
            <G>
              <Path d="M76 50 V62 Q100 72 124 62 V50 Z" fill={c.accentDark} />
              <Path d="M54 44 L100 26 L146 44 L100 62 Z" fill={c.accent} />
              <Circle cx={100} cy={44} r={4} fill={c.accentDark} />
              <Path
                d="M100 44 L138 48 V70"
                stroke={c.gold}
                strokeWidth={3.5}
                strokeLinecap="round"
                fill="none"
              />
              <Rect
                x={133}
                y={68}
                width={10}
                height={12}
                rx={3}
                fill={c.gold}
              />
            </G>
          ) : null}
          {mood === "read" ? (
            <G>
              <Path
                d="M58 148 L100 156 L142 148 L142 184 L100 192 L58 184 Z"
                fill={c.accent}
                stroke={c.accentDark}
                strokeWidth={3}
                strokeLinejoin="round"
              />
              <Path
                d="M64 152 L98 158 L98 186 L64 180 Z M136 152 L102 158 L102 186 L136 180 Z"
                fill={c.eyeWhite}
              />
              <Paw x={56} y={166} r={0.9} />
              <Paw x={144} y={166} r={0.9} />
            </G>
          ) : null}
          {mood === "write" ? (
            <G>
              <G transform="rotate(30 140 150)">
                <Rect
                  x={134}
                  y={110}
                  width={12}
                  height={44}
                  rx={2}
                  fill={c.gold}
                />
                <Rect
                  x={134}
                  y={106}
                  width={12}
                  height={8}
                  rx={2}
                  fill={c.cheek}
                />
                <Path d="M134 154 L140 166 L146 154 Z" fill="#F6D7B0" />
                <Path d="M138.4 162.5 L140 166 L141.6 162.5 Z" fill={c.ink} />
              </G>
              <Paw x={80} y={162} />
              <Paw x={132} y={156} />
            </G>
          ) : null}
        </Layer>

        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, lookStyle]}
        >
          <Layer
            size={box}
            style={[{ transformOrigin: pct(100, EYE_Y) }, blinkStyle]}
          >
            <Eyes mood={mood} />
          </Layer>
        </Animated.View>

        {talking ? (
          <Layer
            size={box}
            style={[{ transformOrigin: pct(100, MOUTH_Y + 5) }, talkStyle]}
          >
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
        {mood === "speak" ? (
          <Path
            d="M168 116 Q178 132 168 148 M182 104 Q198 132 182 160"
            stroke={c.accent}
            strokeWidth={5}
            strokeLinecap="round"
            fill="none"
          />
        ) : null}
        {mood === "hello" ? (
          <Path
            d="M184 108 Q190 112 190 118 M186 96 Q198 104 197 118"
            stroke={c.sleep}
            strokeWidth={4}
            strokeLinecap="round"
            fill="none"
          />
        ) : null}
        {mood === "correct" ? (
          <Path
            d="M152 62 L166 76 L190 46"
            stroke={c.check}
            strokeWidth={9}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ) : null}
        {mood === "celebrate" ? (
          <G>
            <Rect
              x={16}
              y={30}
              width={10}
              height={10}
              rx={2}
              fill={c.gold}
              transform="rotate(20 21 35)"
            />
            <Rect
              x={172}
              y={26}
              width={10}
              height={10}
              rx={2}
              fill={c.pink}
              transform="rotate(-20 177 31)"
            />
            <Circle cx={100} cy={10} r={5} fill={c.check} />
            <Circle cx={184} cy={160} r={4} fill={c.accent} />
            <Circle cx={16} cy={160} r={4} fill={c.pink} />
          </G>
        ) : null}
        {mood === "oops" ? (
          <Path
            d="M170 26 L182 16 M176 40 L192 40 M160 16 L162 4"
            stroke={c.danger}
            strokeWidth={5}
            strokeLinecap="round"
            fill="none"
          />
        ) : null}
        {mood === "worried" ? (
          <Path d="M156 84 Q148 98 156 102 Q164 98 156 84 Z" fill={c.drop} />
        ) : null}
        {mood === "sad" ? (
          <Path d="M68 134 Q62 146 68 150 Q74 146 68 134 Z" fill={c.drop} />
        ) : null}
        {mood === "warn" ? (
          <G>
            <Circle cx={182} cy={74} r={16} fill={c.gold} />
            <Path
              d="M182 63 L182 77"
              stroke={c.warnInk}
              strokeWidth={5}
              strokeLinecap="round"
            />
            <Circle cx={182} cy={85} r={3} fill={c.warnInk} />
          </G>
        ) : null}
        {mood === "sleepy" ? (
          <Path
            d="M152 50 H168 L152 66 H168 M174 26 H186 L174 38 H186"
            stroke={c.sleep}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ) : null}
      </Layer>
    </View>
  );
}

// ---- Side view: Bun in profile (facing right), used while hopping between slides. ----
const S_HEAD =
  "M118 52 C152 52 174 76 174 104 C174 116 170 124 162 130 C150 142 134 148 116 148 C86 148 64 130 64 100 C64 72 86 52 118 52 Z";

/**
 * Bun from the side, facing right (flip it with scaleX -1 to face left). "crouch" sits on
 * the ground; "leap" is stretched out mid-hop. No ground shadow: the screen draws one.
 */
export function MascotSide({
  phase = "crouch",
  size = 120,
}: {
  phase?: "crouch" | "leap";
  size?: number;
}) {
  const uid = `bunside${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const box = size * 1.4;
  const leap = phase === "leap";
  return (
    // Decoration only: screen readers hear the slide, not the hop.
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={box} height={box} viewBox="0 0 200 200">
        {/* Far ear, a touch greyer so it reads as further away. */}
        <G transform={`rotate(${leap ? -30 : -16} 104 64)`}>
          <Outlined
            d="M94 66 C80 42 78 14 90 6 C102 -2 110 24 110 62 Z"
            fill={c.furShade}
          />
          <Path
            d="M96 56 C88 38 87 22 92 16 C97 13 102 30 103 54 Z"
            fill={c.earInnerShade}
          />
        </G>
        {leap ? (
          <G>
            <Outlined d={oval(28, 126, 12, 11)} />
            <Outlined d="M14 168 C24 154 50 150 62 158 C70 164 60 174 44 176 C30 178 12 178 14 168 Z" />
            <Outlined d={oval(74, 140, 46, 28)} />
            <Outlined d="M118 156 C128 152 142 156 144 164 C146 172 134 174 124 170 C116 166 114 160 118 156 Z" />
            <Ellipse cx={84} cy={154} rx={18} ry={10} fill={c.belly} />
          </G>
        ) : (
          <G>
            <Outlined d={oval(30, 150, 13, 12)} />
            <Outlined d={oval(76, 156, 46, 32)} />
            <Outlined d="M36 190 C36 178 54 174 80 176 C98 177 104 186 96 191 C84 196 42 197 36 190 Z" />
            <Outlined d={oval(124, 182, 12, 9)} />
            <Ellipse cx={92} cy={170} rx={18} ry={10} fill={c.belly} />
          </G>
        )}
        <Outlined d={S_HEAD} />
        <Path
          d="M104 56 C100 44 108 40 112 48 C112 36 124 36 122 48 C128 40 136 46 130 56"
          fill={c.fur}
          stroke={c.outline}
          strokeWidth={4.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <Path d="M102 53 L132 53 L130 60 L104 60 Z" fill={c.fur} />
        {/* Near ear with the folded tip, swept back. */}
        <G transform={`rotate(${leap ? -26 : -12} 118 62)`}>
          <Outlined d="M106 64 C98 36 102 10 118 4 C134 -2 150 8 150 24 C150 34 142 36 138 29 C135 24 131 26 130 33 C130 46 128 56 124 64 Z" />
          <Path
            d="M112 56 C108 34 112 18 120 14 C126 12 130 18 128 26 C127 38 124 48 120 56 Z"
            fill={c.earInner}
          />
          <Path
            d="M130 32 C132 20 138 16 146 20"
            stroke={c.outline}
            strokeWidth={3}
            strokeLinecap="round"
            fill="none"
          />
        </G>
        <Headband
          id={uid}
          head={S_HEAD}
          top="M44 60 Q118 86 196 60"
          bottom="M44 82 Q118 108 196 82"
          text={{ d: "M74 80 Q118 94 172 80", offset: "44%", size: 12 }}
        />
        <Ellipse
          cx={150}
          cy={120}
          rx={10}
          ry={6}
          fill={c.cheek}
          opacity={0.85}
        />
        <Ellipse cx={144} cy={105} rx={9.5} ry={11.5} fill={c.ink} />
        <Circle cx={147.5} cy={100.5} r={4.2} fill={c.eyeWhite} />
        <Circle cx={141} cy={109.5} r={1.8} fill={c.eyeWhite} />
        <Path
          d="M164 106 C164 102 168 101 170 104 C171 108 168 111 165 112 C164 110 164 108 164 106 Z"
          fill={c.nose}
        />
        <Path d="M158 120 Q161 124 165 120" {...line} strokeWidth={3.5} />
      </Svg>
    </View>
  );
}
