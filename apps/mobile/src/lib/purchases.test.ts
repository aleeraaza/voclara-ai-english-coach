import { planFor } from "./purchases";

// jest.mock is hoisted above the import, so the native SDK never loads in tests.
jest.mock("react-native-purchases", () => ({ __esModule: true, default: {} }));

// Must match productFor() in supabase/functions/revenuecat-webhook, or a purchase would
// show one plan in the app and grant another.
it("maps store product ids to plans like the webhook does", () => {
  expect(planFor("pro_quarter:base")).toBe("pro_quarter");
  expect(planFor("ninebands_pro_3month")).toBe("pro_quarter");
  expect(planFor("pro_month:monthly")).toBe("pro_month");
  expect(planFor("speaking_pack_10")).toBeNull();
  expect(planFor("something_else")).toBeNull();
});
