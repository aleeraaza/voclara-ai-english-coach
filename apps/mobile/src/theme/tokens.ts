// Raw colour values for places that can't take a className (icon colours, status bar,
// navigation theme). They mirror global.css: change both together.
export const brand = {
  lime: "#BCEB5B",
  orange: "#FF910C",
  purple: "#8B5CF6",
  coral: "#FF5A5F",
  success: "#3FAE5A",
  danger: "#E5484D",
  /** Deeper red for filled destructive buttons: white text on it passes AA (danger doesn't). */
  dangerStrong: "#C2292E",
  /** Dark text/fill used on lime and orange. */
  charcoal: "#242424",
  /** Darkens the chunky bottom edge of buttons and hero cards (used at 20% alpha). */
  shade: "#000000",
  /** Text and icons on purple, charcoal and danger fills. */
  white: "#FFFFFF",
} as const;

/** Mascot artwork (src/components/Mascot.tsx). */
export const mascotColors = {
  bodyLight: "#B9EC6E",
  bodyMid: "#86CB45",
  bodyDark: "#5E9F2E",
  bellyLight: "#F7FFE4",
  outline: "#3F7A1C",
  blush: "#FF7B7B",
  mouth: "#7A1F2B",
  tongue: "#FF7B8A",
  flameTop: "#FFC24D",
  flameBottom: "#FF7A00",
  sweat: "#7FD3FF",
} as const;

/** The app is light-only: one set of theme colours. Mirrors the :root values in global.css. */
export const palette = {
  // Pure white pages; cards and rows are told apart by thin lines, not shadows.
  surface: "#FFFFFF",
  card: "#FFFFFF",
  ink: "#242424",
  muted: "#6B6B6B",
  line: "#EBEBEB",
  field: "#F4F4F4",
  inverse: "#242424",
  onInverse: "#FFFFFF",
  accentText: "#D67500",
  limeText: "#4A7300",
  purpleText: "#6B3FD9",
} as const;

export type Palette = typeof palette;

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

/** CSS variables behind the Tailwind theme colours (bg-surface, text-ink ...). */
export function themeVars(): Record<string, string> {
  return Object.fromEntries(
    (Object.keys(cssName) as (keyof Palette)[]).map((k) => [cssName[k], hexToRgbTriple(palette[k])]),
  );
}
