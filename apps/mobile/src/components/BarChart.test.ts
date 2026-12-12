import { axisMax, labelLines } from "./BarChart";

jest.mock("react-native-svg", () => ({}));
jest.mock("@/theme/useAppTheme", () => ({ useAppTheme: () => ({ colors: {} }) }));

describe("axisMax", () => {
  it("picks 4 whole steps just above the largest value", () => {
    expect(axisMax(9)).toBe(12);
    expect(axisMax(97)).toBe(100);
    expect(axisMax(55)).toBe(60);
    expect(axisMax(1)).toBe(4);
  });
});

describe("labelLines", () => {
  it("keeps short labels, splits long ones as evenly as it can", () => {
    expect(labelLines("Coal", 10)).toEqual(["Coal"]);
    expect(labelLines("Borrowing books", 10)).toEqual(["Borrowing", "books"]);
    expect(labelLines("Events and classes", 10)).toEqual(["Events and", "classes"]);
    expect(labelLines("Supercalifragilistic", 5)).toEqual(["Supercalifragilistic"]);
  });
});
