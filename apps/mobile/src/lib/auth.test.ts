import {
  authErrorMessage,
  EXISTING_ACCOUNT_MESSAGE,
  GOOGLE_TAKEN_MESSAGE,
  isExistingAccount,
  isGuestUser,
  isValidEmail,
  passwordChecks,
  saveProgressErrorMessage,
} from "./auth";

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

describe("guest mode", () => {
  it("tells guests apart from full accounts", () => {
    expect(isGuestUser({ is_anonymous: true })).toBe(true);
    expect(isGuestUser({ is_anonymous: false })).toBe(false);
    expect(isGuestUser({})).toBe(false);
    expect(isGuestUser(null)).toBe(false);
  });

  it("explains when the email or Google account to save to is already taken", () => {
    expect(saveProgressErrorMessage({ code: "email_exists", message: "x" })).toBe(EXISTING_ACCOUNT_MESSAGE);
    expect(saveProgressErrorMessage(new Error("A user with this email address has already been registered"))).toBe(
      EXISTING_ACCOUNT_MESSAGE,
    );
    expect(saveProgressErrorMessage({ code: "identity_already_exists", message: "x" })).toBe(GOOGLE_TAKEN_MESSAGE);
  });

  it("falls back to the normal auth messages", () => {
    const err = new Error("Token has expired or is invalid");
    expect(saveProgressErrorMessage(err)).toBe(authErrorMessage(err));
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
