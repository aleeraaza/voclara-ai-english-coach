import { startRoute } from "./startRoute";

describe("startRoute", () => {
  it("sends each auth state to the one screen its guard allows", () => {
    expect(startRoute({ signedIn: false, recovering: false, onboarded: false })).toBe("/welcome");
    expect(startRoute({ signedIn: true, recovering: true, onboarded: true })).toBe("/new-password");
    // A brand-new account: signed in but not onboarded. This used to loop between "/" and "/home".
    expect(startRoute({ signedIn: true, recovering: false, onboarded: false })).toBe("/onboarding");
    expect(startRoute({ signedIn: true, recovering: false, onboarded: true })).toBe("/home");
  });
});
