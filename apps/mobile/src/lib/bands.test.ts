import { type BandAttempt, counted, formatEstimate, formatSkill, overallEstimate, rangeAround, skillBands, skillTrend } from "./bands";

const at = (module: BandAttempt["module"], overall_band: number, context: BandAttempt["context"] = "practice"): BandAttempt => ({
  module,
  overall_band,
  context,
  created_at: "2026-12-01T00:00:00Z",
});

it("leaves drills out", () => {
  const list = [at("reading", 9, "drill"), at("reading", 6)];
  expect(counted(list)).toHaveLength(1);
  expect(skillBands(list).reading).toEqual({ band: 6, samples: 1 });
  expect(skillTrend([at("reading", 7), at("reading", 4, "drill"), at("reading", 6)], "reading")).toEqual([6, 7]);
});

it("leaves essay rewrites out", () => {
  const list = [at("writing", 7.5, "rewrite"), at("writing", 6)];
  expect(counted(list)).toHaveLength(1);
  expect(skillBands(list).writing).toEqual({ band: 6, samples: 1 });
});

it("averages the last 3 attempts of a skill, IELTS rounding", () => {
  const list = [at("writing", 6.5), at("writing", 6), at("writing", 6), at("writing", 3)];
  expect(skillBands(list).writing).toEqual({ band: 6, samples: 4 }); // (6.5+6+6)/3 = 6.17 -> 6.0
});

it("shows no overall band until all 4 skills are measured", () => {
  expect(overallEstimate(skillBands([at("reading", 6), at("listening", 7), at("writing", 6)]))).toBeNull();
});

it("shows a range with little data and one number with enough", () => {
  const once = skillBands([at("reading", 6), at("listening", 7), at("writing", 6), at("speaking", 6)]);
  const e = overallEstimate(once)!;
  expect(e.sure).toBe(false);
  expect(formatEstimate(e)).toBe("6.0–6.5"); // average 6.25
  const many = skillBands((["reading", "listening", "writing", "speaking"] as const).flatMap((m) => [at(m, 6.5), at(m, 6.5), at(m, 6.5)]));
  expect(formatEstimate(overallEstimate(many)!)).toBe("6.5");
});

it("ranges never promise more than the data shows", () => {
  expect(rangeAround(6.25)).toEqual({ low: 6, high: 6.5 });
  expect(rangeAround(6.5)).toEqual({ low: 6, high: 6.5 });
  expect(formatSkill({ band: 7, samples: 1 })).toBe("6.5–7.0");
  expect(formatSkill({ band: 7, samples: 3 })).toBe("7.0");
});
