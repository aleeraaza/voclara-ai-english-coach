import { shouldAskForReview } from "./review";

// jest hoists these above the import.
jest.mock("expo-store-review", () => ({}));
jest.mock("@react-native-async-storage/async-storage", () => ({}));

const DAY = 86_400_000;

describe("shouldAskForReview", () => {
  it("waits for a 3-day streak", () => {
    expect(shouldAskForReview({ last: null, count: 0 }, 2)).toBe(false);
    expect(shouldAskForReview({ last: null, count: 0 }, 3)).toBe(true);
  });

  it("spaces asks by 90 days and stops after 3", () => {
    const now = 200 * DAY;
    expect(shouldAskForReview({ last: now - 30 * DAY, count: 1 }, 10, now)).toBe(false);
    expect(shouldAskForReview({ last: now - 90 * DAY, count: 1 }, 10, now)).toBe(true);
    expect(shouldAskForReview({ last: now - 365 * DAY, count: 3 }, 10, now)).toBe(false);
  });
});
