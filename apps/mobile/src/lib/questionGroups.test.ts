import { blocksOf, countBlanks, groupsOf, splitBlanks, tableCells, type QuestionGroup } from "./questionGroups";
import type { Question } from "./tests";

const q = (n: number, group?: string): Question => ({
  id: `q${n}`,
  number: n,
  type: group ? "match" : "mcq",
  prompt: `Question ${n}`,
  skill_tag: "reading_general",
  ...(group ? { group } : {}),
});

const box: QuestionGroup = { id: "g1", layout: "wordbox", instructions: "Choose", text: "A ___ and a ___." };

describe("blocksOf", () => {
  it("keeps single questions in order and places a group where its first question is", () => {
    const blocks = blocksOf([q(1), q(2, "g1"), q(3, "g1"), q(4)], [box]);
    expect(blocks.map((b) => (b.kind === "one" ? b.q.id : `${b.group.id}:${b.qs.map((x) => x.id).join(",")}`))).toEqual([
      "q1",
      "g1:q2,q3",
      "q4",
    ]);
  });

  it("shows a question with an unknown group on its own", () => {
    expect(blocksOf([q(1, "missing")], [box])).toEqual([{ kind: "one", q: q(1, "missing") }]);
  });
});

describe("blanks", () => {
  it("splits text at each run of three or more underscores", () => {
    expect(splitBlanks("The ___ opened in _____.")).toEqual(["The ", " opened in ", "."]);
    expect(countBlanks(box.text!)).toBe(2);
    expect(countBlanks("no blanks here")).toBe(0);
  });
});

describe("groupsOf", () => {
  it("reads groups from extra_json and tolerates anything else", () => {
    expect(groupsOf({ groups: [box] })).toEqual([box]);
    expect(groupsOf({})).toEqual([]);
    expect(groupsOf(null)).toEqual([]);
  });
});

describe("tableCells", () => {
  const q = (n: number) => ({ id: `q${n}`, number: n, type: "gap", prompt: "" }) as never;
  it("numbers blanks row by row, left to right", () => {
    const cells = tableCells(
      [
        ["Oslo", "2009", "___"],
        ["___", "2014", "£___ a year"],
      ],
      [q(1), q(2), q(3)],
    );
    expect(cells[0][2].q).toMatchObject({ number: 1 });
    expect(cells[1][0].q).toMatchObject({ number: 2 });
    expect(cells[1][2]).toMatchObject({ pieces: ["£", " a year"], q: { number: 3 } });
    expect(cells[0][0]).toEqual({ pieces: ["Oslo"] });
  });
});
