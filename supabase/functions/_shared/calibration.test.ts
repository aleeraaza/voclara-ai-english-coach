import { assertAlmostEquals, assertEquals } from "jsr:@std/assert@1";

import { calibrationReport } from "./calibration.ts";

const C = ["a", "b", "c", "d"] as const;
const marks = (x: number, y = x, z = x, w = x) => ({ a: x, b: y, c: z, d: w });

Deno.test("perfect agreement meets the target", () => {
  const r = calibrationReport(C, [{ id: "1", examiner: marks(6), grader: marks(6) }]);
  assertEquals(r.overall.mae, 0);
  assertEquals(r.meetsTarget, true);
});

Deno.test("measures error, bias and the within-half-band rate", () => {
  const r = calibrationReport(C, [
    { id: "1", examiner: marks(6), grader: marks(6.5) }, // +0.5, inside
    { id: "2", examiner: marks(6), grader: marks(7) }, // +1, outside
  ]);
  assertAlmostEquals(r.criteria.a.mae, 0.75);
  assertAlmostEquals(r.criteria.a.bias, 0.75);
  assertEquals(r.criteria.a.within, 0.5);
  assertEquals(r.meetsTarget, false);
});

Deno.test("no samples never passes", () => {
  assertEquals(calibrationReport(C, []).meetsTarget, false);
});
