import { describe, expect, it } from "vitest";
import { formatFullDate, formatWholeAmount } from "./format";

describe("formatFullDate", () => {
  it("always shows the year", () => {
    expect(formatFullDate("2026-09-04")).toBe("Sep 4, 2026");
  });
});

describe("formatWholeAmount", () => {
  it("drops the fraction", () => {
    expect(formatWholeAmount(120000.4, "INR")).toBe("₹1,20,000");
    expect(formatWholeAmount(1234.5, "USD")).toBe("$1,235");
  });
});
