import { authErrorMessage, isExistingAccount, isValidEmail, passwordChecks } from "./auth";

jest.mock("./supabase", () => ({ supabase: {} }));
jest.mock("expo-web-browser", () => ({ maybeCompleteAuthSession: jest.fn() }));
jest.mock("expo-auth-session", () => ({ makeRedirectUri: jest.fn() }));

describe("sign-up with an email that already has an account", () => {
  it("is spotted by the empty identities list Supabase returns", () => {
    expect(isExistingAccount({ identities: [] })).toBe(true);
    expect(isExistingAccount({ identities: [{ provider: "email" }] })).toBe(false);
    expect(isExistingAccount({ identities: null })).toBe(false);
    expect(isExistingAccount(null)).toBe(false);
  });
});

describe("password rules (screens A3/A6)", () => {
  it("needs 8+ characters, a letter, a number and a match", () => {
    expect(passwordChecks("abc12345", "abc12345")).toEqual({ length: true, number: true, letter: true, match: true });
    expect(passwordChecks("abcdefgh", "abcdefgh").number).toBe(false);
    expect(passwordChecks("1234567", "1234567").length).toBe(false);
    expect(passwordChecks("abc12345", "abc1234").match).toBe(false);
    expect(passwordChecks("", "").match).toBe(false);
  });
});

describe("helpers", () => {
  it("validates emails", () => {
    expect(isValidEmail(" student@example.com ")).toBe(true);
    expect(isValidEmail("student@")).toBe(false);
  });

  it("turns Supabase errors into plain messages", () => {
    expect(authErrorMessage(new Error("Invalid login credentials"))).toBe("Wrong email or password.");
    expect(authErrorMessage(new Error("Token has expired or is invalid"))).toBe("That code is wrong or expired.");
    for (const kind of ["confirmation", "recovery"]) {
      expect(authErrorMessage(new Error(`Error sending ${kind} email`))).toBe(
        "We couldn't send your code right now. Please try again in a few minutes.",
      );
    }
  });
});
