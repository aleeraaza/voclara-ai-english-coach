import { daysUntil, isoDateFromToday } from "./profile";

// Pure date helpers only: importing profile.ts pulls in supabase, so mock it.
jest.mock("./supabase", () => ({ supabase: {} }));

describe("exam date helpers", () => {
  const today = new Date(2026, 11, 5); // 5 Dec 2026, local time

  it("defaults are counted in whole local days", () => {
    expect(isoDateFromToday(60, today)).toBe("2027-02-03");
    expect(isoDateFromToday(0, today)).toBe("2026-12-05");
  });

  it("counts days until the exam and never goes negative", () => {
    expect(daysUntil("2026-12-05", today)).toBe(0);
    expect(daysUntil("2027-02-03", today)).toBe(60);
    expect(daysUntil("2026-11-01", today)).toBe(0);
    expect(daysUntil(null, today)).toBeNull();
  });
});
