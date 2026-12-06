import { assertEquals } from "jsr:@std/assert@1";

import { FakeGrader, parseModelJson } from "./grader.ts";
import { countPauses, findFillers, paceLabel, wordsPerMinute } from "./speech.ts";

Deno.test("fillers are counted, but 'like' only as a filler", () => {
  assertEquals(findFillers("Um, I really like football. It was, like, amazing, you know.").sort(), ["like", "um", "you know"]);
  assertEquals(findFillers("I like books and I like films."), []);
  assertEquals(findFillers("Uh uh erm"), ["uh", "uh", "erm"]);
});

Deno.test("pauses and pace come from the transcript", () => {
  assertEquals(countPauses("I went (pause) to the (Pause) market"), 2);
  assertEquals(wordsPerMinute("one two three four five six (pause) seven eight nine ten", 5), 120);
  assertEquals(wordsPerMinute("anything", 0), 0);
  assertEquals(paceLabel(120), "Good pace");
  assertEquals(paceLabel(60), "Slow");
});

Deno.test("model JSON may come wrapped in a code fence", () => {
  assertEquals(parseModelJson('```json\n{"a":1}\n```'), { a: 1 });
  assertEquals(parseModelJson('{"a":2}'), { a: 2 });
});

Deno.test("fake grader returns one transcript per recording", async () => {
  const out = (await new FakeGrader().gradeJson("transcribe", "", [
    { text: "x" },
    { inlineData: { mimeType: "audio/mp4", data: "" } },
    { inlineData: { mimeType: "audio/mp4", data: "" } },
  ])) as { recordings: unknown[] };
  assertEquals(out.recordings.length, 2);
});
