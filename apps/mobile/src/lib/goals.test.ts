import { belowMinimum, compactScores, hasAllScores, overallFromScores, startingSkill, stepBand, suggestedTestType } from "./goals";

describe("goals", () => {
  it("suggests the usual test for a reason, and no guess for work", () => {
    expect(suggestedTestType("study")).toBe("academic");
    expect(suggestedTestType("migration")).toBe("general");
    expect(suggestedTestType("work")).toBeNull();
    expect(suggestedTestType("general")).toBeNull();
  });

  it("steps bands by halves between 1 and 9, starting at 6.0", () => {
    expect(stepBand(undefined, 1)).toBe(6);
    expect(stepBand(6, 1)).toBe(6.5);
    expect(stepBand(9, 1)).toBe(9);
    expect(stepBand(1, -1)).toBe(1);
  });

  it("works out the overall band the official way, only with all four", () => {
    expect(overallFromScores({ listening: 6.5, reading: 6.5, writing: 5, speaking: 7 })).toBe(6.5); // 6.25 rounds up
    expect(overallFromScores({ listening: 7 })).toBeNull();
    expect(hasAllScores({ listening: 7, reading: 7, writing: 7 })).toBe(false);
  });

  it("starts with the lowest last score, else the skill that feels weakest", () => {
    expect(startingSkill({ listening: 7, reading: 6.5, writing: 5.5, speaking: 6 }, {})).toBe("writing");
    expect(startingSkill({}, { speaking: "weak", reading: "weak" })).toBe("reading");
    // A skill with no score counts as furthest, as on the server.
    expect(startingSkill({ listening: 7, reading: 6 }, {})).toBe("writing");
    expect(startingSkill({}, { listening: "strong" })).toBe("reading");
    expect(startingSkill({}, {})).toBeNull();
  });

  it("lists skills under the minimum, lowest first", () => {
    expect(belowMinimum({ listening: 6.5, writing: 5.5, speaking: 5 }, 6)).toEqual(["speaking", "writing"]);
    expect(belowMinimum({ writing: 5 }, null)).toEqual([]);
  });

  it("keeps only the scores that were entered", () => {
    expect(compactScores({ writing: 6 })).toEqual({ writing: 6 });
    expect(compactScores({})).toBeNull();
  });
});
