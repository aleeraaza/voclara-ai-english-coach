import { hitSlopFor } from "./a11y";

describe("hitSlopFor", () => {
  it("grows small controls to 48 dp", () => {
    expect(36 + 2 * hitSlopFor(36)).toBeGreaterThanOrEqual(48);
    expect(hitSlopFor(36)).toBe(6);
    expect(hitSlopFor(47)).toBe(1);
  });
  it("leaves big controls alone", () => {
    expect(hitSlopFor(48)).toBe(0);
    expect(hitSlopFor(56)).toBe(0);
  });
});
