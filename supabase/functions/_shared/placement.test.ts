import { assertEquals } from "jsr:@std/assert@1";

import { FakeGrader } from "./grader.ts";
import { scoreSample } from "./placement.ts";

Deno.test("writing sample: criteria snap to half bands and the band uses official rounding", () => {
  const s = scoreSample("writing", {
    criteria_scores: { task_response: 6.2, coherence_cohesion: 6.5, lexical_resource: 5.9, grammar_accuracy: 5.4 },
    top_weakness_tag: "writing_spelling",
  });
  assertEquals(s.criteria, { task_response: 6, coherence_cohesion: 6.5, lexical_resource: 6, grammar_accuracy: 5.5 });
  assertEquals(s.band, 6); // mean 6.0
  assertEquals(s.weakTag, "writing_spelling");
});

Deno.test("speaking sample: unknown tags and missing scores fall back safely", () => {
  const s = scoreSample("speaking", { criteria_scores: { fluency_coherence: 7 }, top_weakness_tag: "made_up" });
  assertEquals(s.criteria.fluency_coherence, 7);
  assertEquals(s.criteria.pronunciation, 1); // missing scores count as the lowest band
  assertEquals(s.weakTag, "speaking_fluency_hesitation");
});

Deno.test("the fake grader answers both placement kinds", async () => {
  const g = new FakeGrader();
  const w = scoreSample("writing", await g.gradeJson("placement_writing", "", [{ text: "x" }]));
  const sp = (await g.gradeJson("placement_speaking", "", [{ text: "x" }])) as { transcript: string };
  assertEquals(w.band, 6);
  assertEquals(sp.transcript.split(" ").length > 10, true);
});
