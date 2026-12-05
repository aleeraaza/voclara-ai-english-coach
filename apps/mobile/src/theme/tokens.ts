// Raw colour values for places that can't take a className (icon colours, status bar,
// navigation theme). They mirror global.css: change both together.
export const brand = {
  lime: "#BCEB5B",
  orange: "#FF910C",
  purple: "#8B5CF6",
  coral: "#FF5A5F",
  success: "#3FAE5A",
  danger: "#E5484D",
  /** Fixed dark text/fill used on lime and orange in both themes. */
  charcoal: "#242424",
  /** Darkens the chunky bottom edge of buttons and hero cards (used at 20% alpha). */
  shade: "#000000",
  /** Text and icons on purple, charcoal and danger fills. */
  white: "#FFFFFF",
} as const;

/** Mascot artwork (src/components/Mascot.tsx). Fixed in both themes, like an illustration. */
export const mascotColors = {
  bodyLight: "#B9EC6E",
  bodyMid: "#86CB45",
  bodyDark: "#5E9F2E",
  bellyLight: "#F7FFE4",
  bellyDark: "#D6F09A",
  bellyLine: "#BFDD7E",
  limb: "#6DB33F",
  limbLine: "#3F7A1C",
  feet: "#4E8A25",
  spikeLine: "#E07800",
  blush: "#FF7B7B",
  mouth: "#7A1F2B",
  tongue: "#FF7B8A",
  flameTop: "#FFC24D",
  flameBottom: "#FF7A00",
  flameCore: "#FFD27A",
  sweat: "#7FD3FF",
} as const;

export const palette = {
  light: {
    surface: "#F6F6F6",
    card: "#FFFFFF",
    ink: "#242424",
    muted: "#6B6B6B",
    line: "#E4E4E4",
    field: "#F0F0F0",
    inverse: "#242424",
    onInverse: "#FFFFFF",
    accentText: "#D67500",
    limeText: "#4A7300",
    purpleText: "#6B3FD9",
  },
  dark: {
    surface: "#121212",
    card: "#242424",
    ink: "#FFFFFF",
    muted: "#AAAAAA",
    line: "#3A3A3A",
    field: "#2E2E2E",
    inverse: "#BCEB5B",
    onInverse: "#121212",
    accentText: "#FF910C",
    limeText: "#BCEB5B",
    purpleText: "#B69CFF",
  },
} as const;

export type Scheme = keyof typeof palette;
export type Palette = (typeof palette)[Scheme];

const cssName: Record<keyof Palette, string> = {
  surface: "--surface",
  card: "--card",
  ink: "--ink",
  muted: "--muted",
  line: "--line",
  field: "--field",
  inverse: "--inverse",
  onInverse: "--on-inverse",
  accentText: "--accent-text",
  limeText: "--lime-text",
  purpleText: "--purple-text",
};

function hexToRgbTriple(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

/** CSS variables behind the Tailwind theme colours (bg-surface, text-ink ...) for a scheme. */
export function themeVars(scheme: Scheme): Record<string, string> {
  return Object.fromEntries(
    (Object.keys(cssName) as (keyof Palette)[]).map((k) => [cssName[k], hexToRgbTriple(palette[scheme][k])]),
  );
}
