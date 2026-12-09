import { inviteText, normaliseCode, resultShareText } from "./share";

describe("share text", () => {
  it("says where the student is and adds their code", () => {
    const t = resultShareText(6, 7, "AB12CD34");
    expect(t).toContain("about 6.0");
    expect(t).toContain("aiming for 7.0");
    expect(t).toContain("AB12CD34");
    expect(t).toContain("IELTS-style practice");
  });

  it("celebrates when the target is already reached", () => {
    expect(resultShareText(7.5, 7, null)).toContain("already at about 7.5");
  });

  it("never claims to be official", () => {
    expect(inviteText("X")).not.toMatch(/official|British Council|IDP/i);
  });

  it("cleans typed codes", () => {
    expect(normaliseCode(" ab12 cd34 ")).toBe("AB12CD34");
  });
});
