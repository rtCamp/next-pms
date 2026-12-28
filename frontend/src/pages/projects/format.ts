import { dayjs } from "frappe-ui";

const FULL = "MMM D, YYYY";

/** A `YYYY-MM-DD` date as "Sep 4, 2026", always with the year. */
export function formatFullDate(isoDate: string): string {
  return dayjs(isoDate, "YYYY-MM-DD").format(FULL);
}

/**
 * A start and end date as one range with an en dash: "Sep 4–18, 2026" in one month,
 * "Sep 4 – Oct 2, 2026" in one year, and both full dates otherwise. Either date alone
 * shows as itself.
 */
export function formatDateRange(
  start: string | null,
  end: string | null,
): string {
  if (!start || !end) {
    const only = start || end;
    return only ? formatFullDate(only) : "";
  }
  const from = dayjs(start, "YYYY-MM-DD");
  const to = dayjs(end, "YYYY-MM-DD");
  if (from.year() !== to.year()) {
    return `${from.format(FULL)} – ${to.format(FULL)}`;
  }
  if (from.month() !== to.month()) {
    return `${from.format("MMM D")} – ${to.format(FULL)}`;
  }
  return `${from.format("MMM D")}–${to.format("D, YYYY")}`;
}
