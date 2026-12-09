import { cn } from "./utils";

it("keeps theme font sizes next to text colours", () => {
  expect(cn("font-bold text-title text-ink")).toBe("font-bold text-title text-ink");
  expect(cn("text-caption text-muted")).toBe("text-caption text-muted");
  // A later size still replaces an earlier one.
  expect(cn("text-body", "text-heading")).toBe("text-heading");
});
