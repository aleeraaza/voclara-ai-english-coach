import { isReferralCode, referralErrorMessage } from "./referral";

jest.mock("./supabase", () => ({ supabase: {} }));
jest.mock("@react-native-async-storage/async-storage", () => ({}));

describe("referralErrorMessage", () => {
  it("words each database error", () => {
    expect(referralErrorMessage({ message: "own_code" })).toMatch(/your own code/);
    expect(referralErrorMessage(new Error("invalid_code"))).toMatch(/couldn't find/);
    expect(referralErrorMessage({ message: "too_late" })).toMatch(/14 days/);
    expect(referralErrorMessage({ message: "account_required" })).toMatch(/Save your progress/);
  });
  it("falls back to a general message", () => {
    expect(referralErrorMessage(new Error("boom"))).toBe("Something went wrong. Please try again.");
  });
});

describe("isReferralCode", () => {
  it("accepts 8 letters or numbers in any case, with spaces", () => {
    expect(isReferralCode("ab12 cd34")).toBe(true);
    expect(isReferralCode("AB12CD3")).toBe(false);
    expect(isReferralCode("AB12-CD34")).toBe(false);
  });
});
