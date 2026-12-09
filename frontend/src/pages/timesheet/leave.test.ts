import { describe, expect, it } from "vitest";
import {
  leaveApplication,
  leaveDurationOptions,
  titleCase,
  type LeaveInput,
} from "./leave";

const INPUT: LeaveInput = {
  employee: "HR-EMP-0001",
  fromDate: "2026-12-14",
  toDate: "2026-12-14",
  leaveDuration: "full-day",
  halfDayDate: "",
  leaveType: "Casual Leave",
  reason: "Personal",
};

describe("titleCase", () => {
  it("title-cases a kebab-case duration", () => {
    expect(titleCase("first-half")).toBe("First Half");
    expect(titleCase("half-day")).toBe("Half Day");
  });
});

describe("leaveDurationOptions", () => {
  it("offers First / Second half where the site has the half field", () => {
    expect(leaveDurationOptions(true)).toEqual([
      { value: "full-day", label: "Full Day" },
      { value: "first-half", label: "First Half" },
      { value: "second-half", label: "Second Half" },
    ]);
  });

  it("offers a plain Half Day without it", () => {
    expect(leaveDurationOptions(false)).toEqual([
      { value: "full-day", label: "Full Day" },
      { value: "half-day", label: "Half Day" },
    ]);
  });
});

describe("leaveApplication", () => {
  it("sends the half chosen where the site has the half field", () => {
    expect(
      leaveApplication({ ...INPUT, leaveDuration: "second-half" }, true),
    ).toEqual({
      employee: "HR-EMP-0001",
      description: "Personal",
      from_date: "2026-12-14",
      to_date: "2026-12-14",
      leave_type: "Casual Leave",
      half_day: true,
      half_day_date: "2026-12-14",
      custom_first_halfsecond_half: "Second Half",
    });
  });

  it("clears the half on a full day where the site has the half field", () => {
    const payload = leaveApplication(INPUT, true);
    expect(payload.half_day).toBe(false);
    expect(payload.half_day_date).toBeUndefined();
    expect(payload.custom_first_halfsecond_half).toBe("");
  });

  it("sends a plain half day without the half field", () => {
    const payload = leaveApplication(
      { ...INPUT, leaveDuration: "half-day" },
      false,
    );
    expect(payload).toEqual({
      employee: "HR-EMP-0001",
      description: "Personal",
      from_date: "2026-12-14",
      to_date: "2026-12-14",
      leave_type: "Casual Leave",
      half_day: true,
      half_day_date: "2026-12-14",
    });
    expect(payload).not.toHaveProperty("custom_first_halfsecond_half");
  });

  it("uses the chosen half day date for a range", () => {
    const payload = leaveApplication(
      {
        ...INPUT,
        toDate: "2026-12-16",
        leaveDuration: "half-day",
        halfDayDate: "2026-12-15",
      },
      false,
    );
    expect(payload.half_day_date).toBe("2026-12-15");
  });
});
