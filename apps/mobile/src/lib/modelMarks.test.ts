import { markQuotes, paragraphs } from "./modelMarks";

describe("markQuotes", () => {
  it("tags each quote with its note, in text order", () => {
    const text = "One two three four five.";
    expect(markQuotes(text, [{ quote: "four" }, { quote: "One two" }])).toEqual([
      { text: "One two", note: 1 },
      { text: " three " },
      { text: "four", note: 0 },
      { text: " five." },
    ]);
  });
  it("skips quotes that are missing or overlap an earlier one", () => {
    expect(markQuotes("abc def", [{ quote: "abc d" }, { quote: "c de" }, { quote: "zzz" }])).toEqual([
      { text: "abc d", note: 0 },
      { text: "ef" },
    ]);
  });
});

describe("paragraphs", () => {
  it("splits at blank lines and drops empty ones", () => {
    expect(paragraphs("A b.\n\nC d.\n \n\nE.")).toEqual(["A b.", "C d.", "E."]);
  });
});
