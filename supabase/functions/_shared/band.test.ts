// Run with: deno test supabase/functions/_shared
import { assertEquals } from "jsr:@std/assert@1";
import { calculateOfficialBand, countWords, snapToHalfBand } from "./band.ts";

Deno.test("overall band rounds .25 up to .5 and .75 up to the next band", () => {
  assertEquals(calculateOfficialBand([6, 6, 6, 6]), 6); // 6.0
  assertEquals(calculateOfficialBand([6, 6, 6, 7]), 6.5); // 6.25
  assertEquals(calculateOfficialBand([6, 6.5, 6, 6]), 6); // 6.125
  assertEquals(calculateOfficialBand([6.5, 6.5, 7, 7]), 7); // 6.75
  assertEquals(calculateOfficialBand([6.5, 6.5, 6.5, 7]), 6.5); // 6.625
});

Deno.test("model scores are clamped and snapped to half bands", () => {
  assertEquals(snapToHalfBand(6.3), 6.5);
  assertEquals(snapToHalfBand(6.2), 6);
  assertEquals(snapToHalfBand(11), 9);
  assertEquals(snapToHalfBand(-2), 1);
  assertEquals(snapToHalfBand(Number.NaN), 1);
});

Deno.test("word count ignores extra whitespace", () => {
  assertEquals(countWords("  In modern   society,\npeople rely  "), 5);
  assertEquals(countWords("   "), 0);
});
