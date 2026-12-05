import { answeredCount, countWords, formatClock, officialBand, overWordLimit, readiness, splitHighlight, splitSegments } from "./exam";
import { tagLabel, tagModule } from "./tags";

describe("exam helpers", () => {
  it("formats clocks", () => {
    expect(formatClock(754)).toBe("12:34");
    expect(formatClock(3725)).toBe("1:02:05");
    expect(formatClock(-5)).toBe("00:00");
  });

  it("counts words and checks gap limits", () => {
    expect(countWords("  people  rely on\nthe internet ")).toBe(5);
    expect(overWordLimit("shade cloth", 2)).toBe(false);
    expect(overWordLimit("light shade cloth", 2)).toBe(true);
    expect(overWordLimit("anything at all", undefined)).toBe(false);
  });

  it("counts answered questions", () => {
    expect(answeredCount({ q1: "A", q2: " ", q3: "rain" })).toBe(2);
  });

  it("highlights the proof sentence", () => {
    expect(splitHighlight("One. Two three. Four.", "Two three.")).toEqual([
      { text: "One. ", mark: false },
      { text: "Two three.", mark: true },
      { text: " Four.", mark: false },
    ]);
    expect(splitHighlight("Text", "missing")).toEqual([{ text: "Text", mark: false }]);
  });

  it("splits an essay around faulty segments in order", () => {
    const parts = splitSegments("people relies on internet a lot", ["on internet", "people relies"]);
    expect(parts).toEqual([
      { text: "people relies", index: 1 },
      { text: " ", index: null },
      { text: "on internet", index: 0 },
      { text: " a lot", index: null },
    ]);
  });

  it("computes readiness against the target", () => {
    expect(readiness([6, 7], 7)).toBeCloseTo(6.5 / 7);
    expect(readiness([], 7)).toBe(0);
    expect(readiness([9], 7)).toBe(1);
  });

  it("rounds the overall band like the server", () => {
    expect(officialBand([6, 6, 6, 7])).toBe(6.5);
    expect(officialBand([6.5, 6.5, 7, 7])).toBe(7);
    expect(officialBand([6, 6.5, 6, 6])).toBe(6);
  });

  it("labels weakness tags", () => {
    expect(tagLabel("reading_tfng")).toBe("True / False / Not Given");
    expect(tagLabel("writing_new_tag")).toBe("New tag");
    expect(tagLabel(null)).toBe("General practice");
    expect(tagModule("speaking_filler_words")).toBe("speaking");
    expect(tagModule("vocab")).toBe("vocab");
  });
});
