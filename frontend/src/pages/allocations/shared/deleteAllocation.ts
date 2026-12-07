import { dayjs } from "frappe-ui";
import type {
  AllocationEventData,
  AllocationSummaryText,
  DeleteAllocationMode,
} from "@/components/GanttGrid";
import type { AllocationPayload } from "./allocationForm";
import { formatISODate } from "./dateWindow";
import { dateKeysInRange, type DayOverridePayload } from "./overrides";
import { booksDate, rangeHours, toDisplayHours } from "./schedule";
import { dayHours } from "./segments";

/** The modes offered for a recurring allocation, as React labelled them. */
export const DELETE_MODE_OPTIONS: {
  label: string;
  value: DeleteAllocationMode;
}[] = [
  { label: "This allocation", value: "only_this" },
  { label: "This and future allocations", value: "this_and_future" },
  { label: "Whole series", value: "all_in_series" },
];

/** The modes a segment's days can be cancelled in: the ones Edit schedule has. */
export type SegmentDeleteMode = Exclude<DeleteAllocationMode, "all_in_series">;

export const SEGMENT_DELETE_MODE_OPTIONS = DELETE_MODE_OPTIONS.filter(
  (option) => option.value !== "all_in_series",
);

/** What `edit_allocation` takes to cancel days of an allocation it otherwise leaves as it is. */
export interface CancelDaysParams {
  name: string;
  edit_mode: SegmentDeleteMode;
  allocation: AllocationPayload;
  day_overrides: DayOverridePayload[];
  deleted_day_overrides: string[];
}

/** A segment's days to cancel, with its allocation's own fields to send back unchanged. */
export interface SegmentCancellation {
  allocationId: string;
  allocation: Omit<AllocationPayload, "customer">;
  days: DayOverridePayload[];
}

/**
 * What removes only this segment, when it is part of what its allocation books. Null when
 * deleting the segment means deleting the allocation: it is the only run of booked days
 * left, or an AI suggestion, which is dismissed whole.
 */
export function segmentCancellation(
  data: AllocationEventData,
): SegmentCancellation | null {
  const {
    allocationId,
    employeeId,
    allocationStartDate,
    allocationEndDate,
    allocationHoursPerDay,
    segmentStartDate,
    segmentEndDate,
  } = data;
  if (
    data.isAiCreated ||
    !allocationId ||
    !employeeId ||
    !allocationStartDate ||
    !allocationEndDate ||
    allocationHoursPerDay === undefined ||
    !segmentStartDate ||
    !segmentEndDate
  ) {
    return null;
  }
  const startDate = formatISODate(allocationStartDate);
  const endDate = formatISODate(allocationEndDate);
  const includeWeekends = Boolean(data.includeWeekends);
  const overrides = new Map(
    (data.override ?? []).map((entry) => [entry.date, entry]),
  );
  const booked = dateKeysInRange(startDate, endDate).filter(
    (date) =>
      booksDate(date, includeWeekends) &&
      dayHours(overrides.get(date), allocationHoursPerDay) > 0,
  );
  const from = formatISODate(segmentStartDate);
  const to = formatISODate(segmentEndDate);
  const inSegment = booked.filter((date) => date >= from && date <= to);
  if (!inSegment.length || inSegment.length === booked.length) return null;
  return {
    allocationId,
    allocation: {
      doctype: "Resource Allocation",
      employee: employeeId,
      project: data.projectId ?? null,
      allocation_start_date: startDate,
      allocation_end_date: endDate,
      hours_allocated_per_day: allocationHoursPerDay,
      include_weekends: includeWeekends,
      include_holidays: Boolean(data.includeHolidays),
      is_billable: Number(Boolean(data.billable)),
      status: data.tentative ? "Tentative" : "Confirmed",
      note: data.note ?? "",
    },
    days: inSegment.map((date) => ({ date, cancelled: 1 })),
  };
}

/** The request that cancels a segment's days on its allocation, or on it and the later ones of its series. */
export function cancelDaysParams(
  segment: SegmentCancellation,
  mode: SegmentDeleteMode,
  customerId: string,
): CancelDaysParams {
  return {
    name: segment.allocationId,
    edit_mode: mode,
    allocation: { ...segment.allocation, customer: customerId },
    day_overrides: segment.days,
    deleted_day_overrides: [],
  };
}

/**
 * The segment being deleted as its card describes it, but with a total that counts only
 * the days the allocation books: a weekends-off allocation spanning a weekend skips it.
 */
export function deleteSummary(
  data: AllocationEventData,
  summary?: AllocationSummaryText,
): AllocationSummaryText {
  const start = data.segmentStartDate ?? data.startDate;
  const end = data.segmentEndDate ?? data.endDate;
  const hours = data.segmentHoursPerDay ?? data.hoursPerDay ?? 0;
  const format = (date: Date) => dayjs(date).format("MMM D, YYYY");
  const total =
    start && end
      ? rangeHours(
          formatISODate(start),
          formatISODate(end),
          hours,
          Boolean(data.includeWeekends),
        )
      : 0;
  return {
    projectName: summary?.projectName ?? data.projectName ?? "",
    dateRange:
      summary?.dateRange ??
      (start && end ? `${format(start)} – ${format(end)}` : ""),
    hoursPerDay: summary?.hoursPerDay ?? `${toDisplayHours(hours)}h/day`,
    totalHours: `${toDisplayHours(total)} hours`,
  };
}

/** The confirmation's question. */
export function deleteMessage(summary: AllocationSummaryText): string {
  return `Are you sure you want to delete "${summary.projectName}" (${summary.dateRange}, ${summary.hoursPerDay}, ${summary.totalHours})? This cannot be undone.`;
}
