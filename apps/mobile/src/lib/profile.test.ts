import { daysUntil, isoDateFromToday, streakState } from "./profile";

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

describe("streakState", () => {
  const today = new Date(2026, 11, 13); // 13 Dec 2026, local time
  const p = (streak_count: number, last_streak_date: string | null, streak_freezes = 0) => ({
    streak_count,
    last_streak_date,
    streak_freezes,
  });

  it("has no streak before the first practice", () => {
    expect(streakState(p(0, null), today)).toBe("none");
    expect(streakState(p(0, "2026-12-01"), today)).toBe("none");
  });

  it("is done for the day after practising today", () => {
    expect(streakState(p(4, "2026-12-13"), today)).toBe("today");
  });

  it("is at risk when the last practice was yesterday", () => {
    expect(streakState(p(4, "2026-12-12"), today)).toBe("atRisk");
  });

  it("is lost after a missed day with no freeze", () => {
    expect(streakState(p(4, "2026-12-11"), today)).toBe("lost");
  });

  it("is still alive while freezes cover the missed days", () => {
    expect(streakState(p(9, "2026-12-11", 1), today)).toBe("atRisk");
    expect(streakState(p(9, "2026-12-10", 2), today)).toBe("atRisk");
    expect(streakState(p(9, "2026-12-09", 2), today)).toBe("lost");
  });
});
