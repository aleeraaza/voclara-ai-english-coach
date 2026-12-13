import { DELETE_DATA, PRIVACY, SUPPORT_EMAIL, TERMS } from "./legal";

const text = (doc: typeof PRIVACY) =>
  [doc.intro, ...doc.sections.flatMap((s) => s.body.flatMap((b) => (typeof b === "string" ? [b] : b.bullets)))].join(" ");

describe("legal pages", () => {
  it("say the app is not affiliated with the official test bodies", () => {
    for (const doc of [PRIVACY, TERMS]) expect(text(doc)).toMatch(/not affiliated with.*IELTS.*British Council.*IDP/);
  });

  it("give a contact address for deletion requests", () => {
    expect(SUPPORT_EMAIL).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]+$/);
    expect(text(PRIVACY)).toContain(SUPPORT_EMAIL);
    expect(text(DELETE_DATA)).toContain(SUPPORT_EMAIL);
  });

  it("name every service that receives student data", () => {
    for (const name of ["Supabase", "Gemini", "RevenueCat", "Google Play", "Sentry"]) expect(text(PRIVACY)).toContain(name);
  });

  it("use unique section headings (they are React keys)", () => {
    for (const doc of [PRIVACY, TERMS, DELETE_DATA]) {
      const headings = doc.sections.map((s) => s.heading);
      expect(new Set(headings).size).toBe(headings.length);
    }
  });
});
