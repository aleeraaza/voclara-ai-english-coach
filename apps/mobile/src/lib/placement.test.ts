import { checkTabFill, feedbackLine, formatBandRange, officialBand, overallFromSkills, type PlacementItem, revealLine, sectionOf } from "./placement";

jest.mock("./supabase", () => ({ supabase: {} }));

describe("quick level check copy", () => {
  it("shows the band range with one decimal", () => {
    expect(formatBandRange(6, 6.5)).toBe("6.0–6.5");
    expect(formatBandRange(8.5, 9)).toBe("8.5–9.0");
  });

  it("praises streaks and never mocks a wrong answer", () => {
    expect(feedbackLine(true, 1)).toBe("Correct!");
    expect(feedbackLine(true, 3)).toBe("3 in a row!");
    expect(feedbackLine(false, 0)).toBe("Not quite. Good try!");
  });

  it("describes the gap to the target", () => {
    expect(revealLine(7, 7)).toMatch(/already around your target/);
    expect(revealLine(6.5, 7)).toMatch(/very close/);
    expect(revealLine(5.5, 7)).toBe("About 1.5 bands to go. We'll get there one day at a time.");
  });
});

describe("officialBand", () => {
  it("rounds the average like the IELTS-style overall band", () => {
    expect(officialBand([6, 6, 6, 6.5])).toBe(6); // 6.125
    expect(officialBand([6, 6, 6.5, 6.5])).toBe(6.5); // 6.25 rounds up
    expect(officialBand([6.5, 6.5, 6.5, 7])).toBe(6.5); // 6.625
    expect(officialBand([6.5, 7, 7, 7])).toBe(7); // 6.875
    expect(officialBand([6.5, 6.5, 7, 7])).toBe(7); // 6.75 rounds up
  });
});

describe("overallFromSkills", () => {
  it("uses only the skills that were measured", () => {
    expect(overallFromSkills({ listening: 6, reading: 7 })).toBe(6.5);
    expect(overallFromSkills({ listening: 6, reading: 6, writing: 5.5, speaking: 6 })).toBe(6);
  });
  it("is null when nothing was measured", () => {
    expect(overallFromSkills({})).toBeNull();
  });
});

describe("quick check tabs", () => {
  const base: PlacementItem = { id: "x", kind: "listening", prompt: "", body: null, audio_text: null, options: [], number: 1, total: 10 };

  it("fills Listening first, then Reading", () => {
    const listening = { ...base, section: "listening" as const, section_number: 3, section_total: 5 };
    expect(checkTabFill(listening, 2)).toEqual({ listening: 0.4, reading: 0, writing: 0, speaking: 0 });
    const reading = { ...base, kind: "vocab" as const, section: "reading" as const, section_number: 1, section_total: 5 };
    expect(checkTabFill(reading, 1)).toEqual({ listening: 1, reading: 0.2, writing: 0, speaking: 0 });
  });

  it("works with an older server that sends no section", () => {
    expect(sectionOf({ kind: "grammar" })).toBe("reading");
    expect(sectionOf({ kind: "listening" })).toBe("listening");
    expect(checkTabFill({ ...base, kind: "reading" }, 5).reading).toBe(0.5);
  });
});
