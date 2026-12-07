import { brand, palette, themeVars } from "./tokens";

// WCAG contrast ratio between two hex colours.
function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe.each(["light", "dark"] as const)("%s theme", (scheme) => {
  const p = palette[scheme];

  it("body text passes AA (4.5:1) on surfaces and cards", () => {
    for (const bg of [p.surface, p.card]) {
      expect(contrast(p.ink, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.muted, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.accentText, bg)).toBeGreaterThanOrEqual(3); // bold link text (large/bold AA)
      expect(contrast(p.limeText, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.purpleText, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("primary button text passes AA", () => {
    expect(contrast(p.onInverse, p.inverse)).toBeGreaterThanOrEqual(4.5);
  });

  it("exposes every token as an R G B variable", () => {
    const v = themeVars(scheme);
    expect(v["--surface"]).toMatch(/^\d+ \d+ \d+$/);
    expect(Object.keys(v)).toHaveLength(Object.keys(p).length);
  });
});

it("dark text on lime and orange accents passes AA", () => {
  expect(contrast("#242424", "#BCEB5B")).toBeGreaterThanOrEqual(4.5);
  expect(contrast("#242424", "#FF910C")).toBeGreaterThanOrEqual(4.5);
});

it("white text on the delete button's red passes AA", () => {
  expect(contrast(brand.white, brand.dangerStrong)).toBeGreaterThanOrEqual(4.5);
});
