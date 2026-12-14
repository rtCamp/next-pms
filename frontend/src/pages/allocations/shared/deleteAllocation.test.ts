import { describe, expect, it } from "vitest";
import {
  cancelDaysParams,
  deleteMessage,
  deleteSummary,
  segmentCancellation,
} from "./deleteAllocation";

const data = {
  projectName: "Atlas",
  // Fri Oct 23 to Mon Oct 26
  segmentStartDate: new Date(2026, 9, 23),
  segmentEndDate: new Date(2026, 9, 26),
  segmentHoursPerDay: 4,
};

describe("deleteSummary", () => {
  it("counts only the days a weekends-off allocation books", () => {
    expect(deleteSummary(data)).toEqual({
      projectName: "Atlas",
      dateRange: "Oct 23, 2026 – Oct 26, 2026",
      hoursPerDay: "4h/day",
      totalHours: "8 hours",
    });
    expect(deleteSummary({ ...data, includeWeekends: true }).totalHours).toBe(
      "16 hours",
    );
  });

  it("keeps the card's own labels, replacing only the total", () => {
    expect(
      deleteSummary(data, {
        projectName: "Atlas Portal",
        dateRange: "card range",
        hoursPerDay: "4h/day",
        totalHours: "16 hours",
      }),
    ).toEqual({
      projectName: "Atlas Portal",
      dateRange: "card range",
      hoursPerDay: "4h/day",
      totalHours: "8 hours",
    });
  });
});

describe("deleteMessage", () => {
  it("asks about the allocation", () => {
    expect(deleteMessage(deleteSummary(data))).toBe(
      'Are you sure you want to delete "Atlas" (Oct 23, 2026 – Oct 26, 2026, 4h/day, 8 hours)? This cannot be undone.',
    );
  });
});

// Mon Oct 19 to Fri Oct 23, 8h a day
const week = {
  allocationId: "RA-1",
  employeeId: "EMP-1",
  projectId: "PROJ-1",
  allocationStartDate: new Date(2026, 9, 19),
  allocationEndDate: new Date(2026, 9, 23),
  allocationHoursPerDay: 8,
  billable: true,
  note: "Sprint",
};
const segment = (from: number, to: number) => ({
  segmentStartDate: new Date(2026, 9, from),
  segmentEndDate: new Date(2026, 9, to),
});
const cancelledDates = (data: Parameters<typeof segmentCancellation>[0]) =>
  segmentCancellation(data)?.days.map((day) => day.date);

describe("segmentCancellation", () => {
  const monTueHalved = [
    { date: "2026-10-19", hours: 4 },
    { date: "2026-10-20", hours: 4 },
  ];

  it("cancels only the segment's days at the start, middle or end of the allocation", () => {
    expect(
      segmentCancellation({
        ...week,
        override: monTueHalved,
        ...segment(19, 20),
      }),
    ).toEqual({
      allocationId: "RA-1",
      allocation: {
        doctype: "Resource Allocation",
        employee: "EMP-1",
        project: "PROJ-1",
        allocation_start_date: "2026-10-19",
        allocation_end_date: "2026-10-23",
        hours_allocated_per_day: 8,
        include_weekends: false,
        include_holidays: false,
        is_billable: 1,
        status: "Confirmed",
        note: "Sprint",
      },
      days: [
        { date: "2026-10-19", cancelled: 1 },
        { date: "2026-10-20", cancelled: 1 },
      ],
    });
    expect(
      cancelledDates({
        ...week,
        override: [{ date: "2026-10-21", hours: 4 }],
        ...segment(21, 21),
      }),
    ).toEqual(["2026-10-21"]);
    expect(
      cancelledDates({ ...week, override: monTueHalved, ...segment(21, 23) }),
    ).toEqual(["2026-10-21", "2026-10-22", "2026-10-23"]);
  });

  it("skips the weekend of a weekends-off allocation", () => {
    expect(
      cancelledDates({
        ...week,
        allocationEndDate: new Date(2026, 9, 27),
        override: [{ date: "2026-10-19", hours: 4 }],
        ...segment(20, 27),
      }),
    ).toEqual([
      "2026-10-20",
      "2026-10-21",
      "2026-10-22",
      "2026-10-23",
      "2026-10-26",
      "2026-10-27",
    ]);
  });

  it("leaves the whole allocation to be deleted when the segment is all it books", () => {
    expect(segmentCancellation({ ...week, ...segment(19, 23) })).toBeNull();
    expect(
      segmentCancellation({
        ...week,
        override: [
          { date: "2026-10-19", cancelled: 1 },
          { date: "2026-10-20", cancelled: 1 },
        ],
        ...segment(21, 23),
      }),
    ).toBeNull();
  });

  it("leaves an AI suggestion to be dismissed whole", () => {
    expect(
      segmentCancellation({
        ...week,
        isAiCreated: true,
        allocationEndDate: new Date(2026, 9, 30),
        ...segment(19, 23),
      }),
    ).toBeNull();
  });
});

describe("cancelDaysParams", () => {
  it("sends the allocation back with its customer and the days to cancel", () => {
    const cancellation = segmentCancellation({
      ...week,
      override: [{ date: "2026-10-19", hours: 4 }],
      ...segment(19, 19),
    });
    expect(cancellation).not.toBeNull();
    expect(
      cancelDaysParams(cancellation!, "this_and_future", "CUST-1"),
    ).toEqual({
      name: "RA-1",
      edit_mode: "this_and_future",
      allocation: { ...cancellation!.allocation, customer: "CUST-1" },
      day_overrides: [{ date: "2026-10-19", cancelled: 1 }],
      deleted_day_overrides: [],
    });
  });
});
