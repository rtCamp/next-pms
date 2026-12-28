import { describe, expect, it } from "vitest";
import { formatDateRange, formatFullDate } from "./format";

describe("formatFullDate", () => {
  it("always shows the year", () => {
    expect(formatFullDate("2026-09-04")).toBe("Sep 4, 2026");
  });
});

describe("formatDateRange", () => {
  it("shortens a range inside one month", () => {
    expect(formatDateRange("2026-09-04", "2026-09-18")).toBe("Sep 4–18, 2026");
  });

  it("shortens a range inside one year", () => {
    expect(formatDateRange("2026-09-04", "2026-10-02")).toBe(
      "Sep 4 – Oct 2, 2026",
    );
  });

  it("shows both full dates across years", () => {
    expect(formatDateRange("2026-12-01", "2027-01-15")).toBe(
      "Dec 1, 2026 – Jan 15, 2027",
    );
  });

  it("shows a lone date as itself, and nothing for none", () => {
    expect(formatDateRange("2026-09-04", null)).toBe("Sep 4, 2026");
    expect(formatDateRange(null, "2026-09-18")).toBe("Sep 18, 2026");
    expect(formatDateRange(null, null)).toBe("");
  });
});
