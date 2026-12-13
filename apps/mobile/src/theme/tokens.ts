// Nine Bands "Bento" theme (PREMIUM_PLAN.md, Phase 1.1). The only place raw colour values
// live, with tailwind.config.js and the light defaults in global.css: change them together.
//
// The idea: a grey canvas, white tiles, black for the one action per screen, and one ink
// blue (Pip's colour) that always means "you, now": your focus, your progress, selected.

/** Fixed colours for places that can't take a className (icons, SVG, status bar). */
export const brand = {
  /** Pip blue: focus, progress, selected, the brand button. */
  blue: "#2F45E6",
  /** Blue tint behind selected options and focus tags. */
  blueSoft: "#EEF0FF",
  /** Blue text on white or on blueSoft (AA). */
  blueText: "#2338C4",
  /** Yellow marker behind proof sentences in reviews. */
  marker: "#FFE58A",
  success: "#0B7A3E",
  successSoft: "#E7F6EE",
  /** Dark amber text on the soft yellow (legacy "orange" tags). */
  amberText: "#7A5300",
  danger: "#C62F2F",
  dangerSoft: "#FDECEC",
  /** Filled destructive buttons: white text on it passes AA. */
  dangerStrong: "#B42424",
  /** Near-black for primary buttons and big numbers. */
  charcoal: "#15171C",
  /** Shadows only. */
  shade: "#000000",
  white: "#FFFFFF",

  // Legacy names from the v2 theme, kept so older screens keep working while they are
  // rebuilt. They now point at Bento colours. Don't use them in new code.
  lime: "#2F45E6",
  /** Amber for legacy warning icons and lines (fills use the Tailwind orange). */
  orange: "#B86E00",
  purple: "#2F45E6",
  coral: "#C62F2F",
} as const;

/** Bun the bunny (src/components/Mascot.tsx): milk-white fur with a Pip-blue "9 Bands" headband. */
export const mascotColors = {
  fur: "#FFFFFF",
  /** The far ear in the side view, a touch greyer so it reads as further away. */
  furShade: "#EEF0F8",
  earInnerShade: "#F4C2CE",
  outline: "#B4BBDA",
  belly: "#FFF1F4",
  earInner: "#FFB6C6",
  cheek: "#FFB0C2",
  nose: "#F2849C",
  ink: "#2A2233",
  mouth: "#7A2430",
  tongue: "#F07A8E",
  eyeWhite: "#FFFFFF",
  accent: "#2F45E6",
  accentDark: "#1F33B8",
  check: "#21A66B",
  gold: "#FFB020",
  warnInk: "#5A3A00",
  pink: "#FF6B8B",
  danger: "#E0413A",
  drop: "#6FB8EE",
  sleep: "#8A93C4",
} as const;

/** Theme colours behind the Tailwind names (bg-surface, text-ink ...). Light only. */
export const palette = {
  /** Page background on hubs and tabs: the grey canvas. */
  surface: "#F2F3F5",
  /** Page background in focus mode (lessons, tests, auth) and inside sheets. */
  paper: "#FFFFFF",
  /** Tiles and cards. */
  card: "#FFFFFF",
  ink: "#15171C",
  muted: "#5E626B",
  /** Hairlines inside lists and around fields. */
  line: "#E3E5EA",
  /** Soft fills: chips, tracks, tiles on a white page. */
  field: "#F2F3F5",
  inverse: "#15171C",
  onInverse: "#FFFFFF",
  /** Text links and focus labels. */
  accentText: "#2338C4",
  /** Legacy names (see brand): both are now blue text. */
  limeText: "#2338C4",
  purpleText: "#2338C4",
} as const;

export type Palette = typeof palette;

const cssName: Record<keyof Palette, string> = {
  surface: "--surface",
  paper: "--paper",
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

/** Spacing and shape (Phase 1.1): one tile radius, one field radius, pill buttons. */
export const shape = { tile: 24, field: 14, option: 16 } as const;

/** Series colours for exam charts (Writing Task 1): blue, ink, light blue. */
export const chartSeries = ["#2F45E6", "#15171C", "#8E9AF0"] as const;
