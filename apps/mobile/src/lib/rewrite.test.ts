import { criteriaChanges, diffStats, wordDiff } from "./rewrite";

const join = (parts: { text: string }[]) => parts.map((p) => p.text).join("");

describe("wordDiff", () => {
  it("marks a changed word as removed then added, keeping the rest", () => {
    expect(wordDiff("Cities is busy.", "Cities are busy.")).toEqual([
      { kind: "same", text: "Cities " },
      { kind: "removed", text: "is" },
      { kind: "added", text: "are" },
      { kind: "same", text: " busy." },
    ]);
  });

  it("rebuilds both texts from its pieces", () => {
    const before = "First, many people drive. Second, buses are slow.";
    const after = "Firstly, many people drive to work. Buses are slow.";
    const parts = wordDiff(before, after);
    expect(join(parts.filter((p) => p.kind !== "added"))).toBe(before);
    expect(join(parts.filter((p) => p.kind !== "removed"))).toBe(after);
  });

  it("handles empty text and identical text", () => {
    expect(wordDiff("", "New words")).toEqual([{ kind: "added", text: "New words" }]);
    expect(wordDiff("Same text", "Same text")).toEqual([{ kind: "same", text: "Same text" }]);
  });
});

describe("diffStats", () => {
  it("counts words, not spaces", () => {
    expect(diffStats(wordDiff("a b c", "a x y c"))).toEqual({ added: 2, removed: 1 });
  });
});

describe("criteriaChanges", () => {
  it("gives each criterion's before, after and change in half bands", () => {
    expect(criteriaChanges(["grammar", "lexis"], { grammar: 5.5, lexis: "6" }, { grammar: 6.5, lexis: 6 })).toEqual([
      { key: "grammar", before: 5.5, after: 6.5, delta: 1 },
      { key: "lexis", before: 6, after: 6, delta: 0 },
    ]);
  });
});
