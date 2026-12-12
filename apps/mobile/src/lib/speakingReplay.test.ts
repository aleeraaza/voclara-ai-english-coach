import { audioDeletedOn, clockOf, markPhrases, recordingPaths, seekFor, sentenceAt, sentencesOf } from "./speakingReplay";

describe("sentencesOf", () => {
  it("splits on sentence ends and covers the whole transcript in order", () => {
    const s = sentencesOf("I live in Lahore. It is busy! Do you know it? Yes");
    expect(s.map((x) => x.text)).toEqual(["I live in Lahore.", "It is busy!", "Do you know it?", "Yes"]);
    expect(s[0].from).toBe(0);
    expect(s[s.length - 1].to).toBe(1);
    s.slice(1).forEach((x, i) => expect(x.from).toBeCloseTo(s[i].to));
  });

  it("returns nothing for an empty transcript", () => {
    expect(sentencesOf("  ")).toEqual([]);
  });
});

describe("sentenceAt and seekFor", () => {
  const s = sentencesOf("One two three. Four five six.");
  it("finds the sentence by the share of the recording played", () => {
    expect(sentenceAt(s, 1, 10)).toBe(0);
    expect(sentenceAt(s, 9, 10)).toBe(1);
    expect(sentenceAt(s, 10, 10)).toBe(1);
    expect(sentenceAt(s, 3, 0)).toBe(-1);
  });
  it("starts a sentence a little early, never before zero", () => {
    expect(seekFor(s[0], 10)).toBe(0);
    expect(seekFor(s[1], 10)).toBeCloseTo(s[1].from * 10 - 0.4);
  });
});

describe("recordingPaths", () => {
  it("reads the stored list and survives a cleared link", () => {
    expect(recordingPaths("u/1-1-a.m4a,u/1-2-b.m4a")).toEqual(["u/1-1-a.m4a", "u/1-2-b.m4a"]);
    expect(recordingPaths(null)).toEqual([]);
  });
});

describe("audioDeletedOn", () => {
  it("is 30 days after the attempt", () => {
    expect(audioDeletedOn("2026-12-01T10:00:00Z").toISOString().slice(0, 10)).toBe("2026-12-31");
  });
});

describe("markPhrases", () => {
  it("marks each phrase where it appears, ignoring case", () => {
    expect(markPhrases("I am agree with it. Very much.", ["am agree", "very much"])).toEqual([
      { text: "I ", mark: null },
      { text: "am agree", mark: 0 },
      { text: " with it. ", mark: null },
      { text: "Very much", mark: 1 },
      { text: ".", mark: null },
    ]);
    expect(markPhrases("Nothing here", ["absent"])).toEqual([{ text: "Nothing here", mark: null }]);
  });
});

it("clockOf formats minutes and seconds", () => {
  expect(clockOf(75)).toBe("1:15");
  expect(clockOf(5.9)).toBe("0:05");
});
