/**
 * Voclara design tokens: the Stitch "playful" system.
 *
 * The ONLY place raw colours, sizes, radii, shadows, gradients and timings are
 * defined. Screens and components read them through `useTheme()` and never
 * hard-code a hex value or a magic number. Rules: apps/mobile/DESIGN.md.
 *
 * - Feather green: the brand. Chunks, progress, the main button.
 * - Gold: wins, streaks, and the button that sits on a green hero.
 * - Sky and lavender: interview, drills, and info.
 * - Leaf paper in light mode, deep leaf-black at night.
 */

export type ColorScheme = 'light' | 'dark';

/** Raw palette. Do not use directly in screens: use `colors` roles below. */
export const palette = {
  feather: '#58CC02',
  featherDark: '#46A302',
  green: '#2A6900',
  greenMid: '#378500',
  greenInk: '#133800',
  greenSoft: '#E6F7D4',
  onGreenSoft: '#F8FFED',

  gold: '#FFC800',
  goldContainer: '#FEC700',
  goldSoft: '#FFF5CC',
  goldInk: '#6E5400',
  goldDeep: '#3E2E00',

  sky: '#1CB0F6',
  skyDeep: '#00628C',
  skySoft: '#E2F4FF',
  skyBright: '#88CEFF',

  lavender: '#8942E5',
  lavenderSoft: '#F3EBFF',
  lavenderBright: '#D4B4FF',

  leaf: '#23935E',
  leafSoft: '#DCF3E6',
  leafBright: '#5CC791',
  coral: '#BA1A1A',
  coralSoft: '#FFDAD6',
  coralBright: '#FFB4AB',

  paper: '#FFFFFF',
  leafPaper: '#F5FCEB',
  leafLow: '#F0F6E5',
  leafHigh: '#E4EBDA',
  outline: '#BFCAB3',
  ink: '#171D13',
  inkMuted: '#404A38',

  night: '#0F150B',
  nightRaised: '#171D13',
  nightLow: '#1B2117',
  nightHigh: '#262C21',
  nightLine: '#404A38',
  mist: '#DEE5D4',
  fog: '#BFCAB3',
} as const;

/** Semantic colour roles. Every colour on screen comes from one of these. */
export interface Colors {
  /** Screen background. */
  bg: string;
  /** Cards, sheets, inputs. */
  surface: string;
  /** Subtle fills: chips, tracks, pressed rows. */
  surfaceAlt: string;
  /** Hairlines and input borders. */
  border: string;
  text: string;
  /** Secondary text. Never for body copy under 14 px on surfaceAlt. */
  textMuted: string;
  /** Text and icons on `primary` / `brand` gradients. */
  onPrimary: string;
  primary: string;
  primaryPressed: string;
  /** Tinted background behind primary icons and selected chips. */
  primarySoft: string;
  /** Marigold: one per screen, for the main win/celebration or CTA glow. */
  accent: string;
  onAccent: string;
  accentSoft: string;
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  /** Secondary data colour for charts and drills. */
  info: string;
  infoSoft: string;
  /** Interview mode. */
  violet: string;
  violetSoft: string;
  /** The darker lip under a chunky 3D button. */
  depth: string;
  /** Scrim behind sheets and modals. */
  overlay: string;
  /** Text on the always-dark live-session canvas. */
  onCanvas: string;
  onCanvasMuted: string;
  /** Text and icons on the brand/mode gradients (dark in both themes). */
  onBrand: string;
  onBrandMuted: string;
  /** Secondary text on marigold surfaces. */
  onAccentMuted: string;
  /** Translucent fills on the canvas (buttons, chips, tutor bubbles). */
  glass: string;
  glassStrong: string;
  /** The learner's caption bubble on the canvas. */
  learnerBubble: string;
}

export const colors: Record<ColorScheme, Colors> = {
  light: {
    bg: palette.leafPaper,
    surface: palette.paper,
    surfaceAlt: palette.leafLow,
    border: palette.outline,
    text: palette.ink,
    textMuted: palette.inkMuted,
    onPrimary: palette.paper,
    primary: palette.green,
    primaryPressed: palette.greenMid,
    primarySoft: palette.greenSoft,
    accent: palette.goldContainer,
    onAccent: palette.goldInk,
    accentSoft: palette.goldSoft,
    success: palette.leaf,
    successSoft: palette.leafSoft,
    danger: palette.coral,
    dangerSoft: palette.coralSoft,
    info: palette.skyDeep,
    infoSoft: palette.skySoft,
    violet: palette.lavender,
    violetSoft: palette.lavenderSoft,
    depth: palette.featherDark,
    overlay: 'rgba(15, 21, 11, 0.55)',
    onCanvas: palette.mist,
    onCanvasMuted: palette.fog,
    onBrand: '#FFFFFF',
    onBrandMuted: palette.onGreenSoft,
    onAccentMuted: 'rgba(110, 84, 0, 0.78)',
    glass: 'rgba(255, 255, 255, 0.10)',
    glassStrong: 'rgba(255, 255, 255, 0.18)',
    learnerBubble: 'rgba(125, 221, 70, 0.22)',
  },
  dark: {
    bg: palette.night,
    surface: palette.nightRaised,
    surfaceAlt: palette.nightHigh,
    border: palette.nightLine,
    text: palette.mist,
    textMuted: palette.fog,
    onPrimary: palette.greenInk,
    primary: '#7DDD46',
    primaryPressed: '#48A505',
    primarySoft: '#16320A',
    accent: palette.goldContainer,
    onAccent: palette.goldDeep,
    accentSoft: '#3E2E00',
    success: palette.leafBright,
    successSoft: '#133B29',
    danger: palette.coralBright,
    dangerSoft: '#3D1C1A',
    info: palette.skyBright,
    infoSoft: '#00344D',
    violet: palette.lavenderBright,
    violetSoft: '#2A1848',
    depth: palette.featherDark,
    overlay: 'rgba(0, 0, 0, 0.6)',
    onCanvas: palette.mist,
    onCanvasMuted: palette.fog,
    onBrand: '#FFFFFF',
    onBrandMuted: 'rgba(248, 255, 237, 0.84)',
    onAccentMuted: 'rgba(62, 46, 0, 0.78)',
    glass: 'rgba(255, 255, 255, 0.10)',
    glassStrong: 'rgba(255, 255, 255, 0.18)',
    learnerBubble: 'rgba(125, 221, 70, 0.22)',
  },
};

/**
 * Gradients as CSS strings for the native `backgroundImage` style
 * (React Native 0.76+; no extra package). Use through `<Gradient>`.
 */
export interface Gradients {
  /** Hero cards and the splash: deep teal into bright teal. */
  brand: string;
  /** The live-session canvas (always dark). */
  canvas: string;
  /** Warm glow behind wins and the primary CTA. */
  sunrise: string;
  /** Soft tint for screen headers. */
  wash: string;
  /** The voice orb. */
  orb: string;
  /** Mode tiles. */
  talk: string;
  mock: string;
  interview: string;
  drill: string;
}

export const gradients: Record<ColorScheme, Gradients> = {
  light: {
    brand: `linear-gradient(180deg, ${palette.greenMid} 0%, ${palette.green} 55%, ${palette.greenInk} 100%)`,
    canvas: `radial-gradient(circle at 50% 35%, ${palette.nightHigh} 0%, ${palette.night} 70%)`,
    sunrise: `linear-gradient(180deg, ${palette.gold} 0%, ${palette.goldContainer} 100%)`,
    wash: `linear-gradient(180deg, ${palette.greenSoft} 0%, ${palette.leafPaper} 100%)`,
    orb: `radial-gradient(circle at 35% 30%, ${palette.gold} 0%, ${palette.feather} 45%, ${palette.green} 100%)`,
    talk: `linear-gradient(180deg, ${palette.greenMid} 0%, ${palette.green} 100%)`,
    mock: `linear-gradient(180deg, ${palette.gold} 0%, ${palette.goldContainer} 100%)`,
    interview: `linear-gradient(180deg, ${palette.lavenderBright} 0%, ${palette.lavender} 100%)`,
    drill: `linear-gradient(180deg, ${palette.sky} 0%, ${palette.skyDeep} 100%)`,
  },
  dark: {
    brand: `linear-gradient(180deg, #48A505 0%, ${palette.green} 55%, ${palette.night} 100%)`,
    canvas: `radial-gradient(circle at 50% 35%, ${palette.nightLow} 0%, ${palette.night} 70%)`,
    sunrise: `linear-gradient(180deg, ${palette.gold} 0%, ${palette.goldContainer} 100%)`,
    wash: `linear-gradient(180deg, ${palette.nightHigh} 0%, ${palette.night} 100%)`,
    orb: `radial-gradient(circle at 35% 30%, ${palette.gold} 0%, #7DDD46 45%, ${palette.greenInk} 100%)`,
    talk: `linear-gradient(180deg, #7DDD46 0%, ${palette.green} 100%)`,
    mock: `linear-gradient(180deg, ${palette.gold} 0%, ${palette.goldContainer} 100%)`,
    interview: `linear-gradient(180deg, ${palette.lavenderBright} 0%, ${palette.lavender} 100%)`,
    drill: `linear-gradient(180deg, ${palette.skyBright} 0%, ${palette.skyDeep} 100%)`,
  },
};

/** 4-point grid. Use these, never arbitrary padding. */
export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

/** Font families (Plus Jakarta Sans, loaded at startup in the root layout). */
export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

/** Type scale. Use through `<Txt variant>`. */
export const type = {
  display: { fontFamily: fonts.extrabold, fontSize: 34, lineHeight: 40, letterSpacing: -0.6 },
  title: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.1 },
  body: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
  label: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 16, letterSpacing: 0.8, textTransform: 'uppercase' as const },
  /** Big numbers: bands, timers, minutes. */
  metric: { fontFamily: fonts.extrabold, fontSize: 44, lineHeight: 48, letterSpacing: -1, fontVariant: ['tabular-nums' as const] },
} as const;

export type TypeVariant = keyof typeof type;

/** Elevation as native `boxShadow` strings (React Native 0.76+). */
export const shadows: Record<ColorScheme, { card: string; raised: string; glow: string; none: string }> = {
  light: {
    none: 'none',
    card: '0px 1px 2px rgba(14, 30, 28, 0.06), 0px 4px 14px rgba(14, 30, 28, 0.06)',
    raised: '0px 8px 24px rgba(14, 30, 28, 0.14)',
    glow: `0px 8px 0px ${palette.featherDark}`,
  },
  dark: {
    none: 'none',
    card: '0px 1px 0px rgba(255, 255, 255, 0.03)',
    raised: '0px 10px 28px rgba(0, 0, 0, 0.45)',
    glow: `0px 8px 0px ${palette.featherDark}`,
  },
};

/** Motion. Keep it calm: nothing loops faster than `breath`. */
export const motion = {
  fast: 150,
  base: 250,
  slow: 400,
  /** Splash wordmark entrance. */
  intro: 700,
  /** Idle orb breathing / sound-wave cycle. */
  breath: 1400,
  /** Minimum time the animated splash stays up (so it never flickers). */
  splashMin: 1400,
} as const;

/** Minimum touch target (WCAG 2.5.5 / Android 48 dp). */
export const touch = { min: 48 } as const;
