import { LEAVE_DURATIONS, PLAIN_LEAVE_DURATIONS } from "./constants";
import type { LeaveDuration } from "./types";

/** What the time-off dialog collects, for `leaveApplication`. */
export interface LeaveInput {
  employee: string;
  fromDate: string;
  toDate: string;
  leaveDuration: LeaveDuration;
  halfDayDate: string;
  leaveType: string;
  reason: string;
}

/** `"first-half"` → `"First Half"`. */
export function titleCase(value: string): string {
  return value
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * The dialog's duration choices: First / Second half only where Leave Application has
 * `custom_first_halfsecond_half` (from another app), else a plain Half Day.
 */
export function leaveDurationOptions(hasHalfField: boolean) {
  return (hasHalfField ? LEAVE_DURATIONS : PLAIN_LEAVE_DURATIONS).map(
    (value) => ({ value, label: titleCase(value) }),
  );
}

/**
 * The Leave Application to insert. `custom_first_halfsecond_half` is sent only where
 * the site has it, since a write to a missing field is silently dropped.
 */
export function leaveApplication(
  input: LeaveInput,
  hasHalfField: boolean,
): Record<string, unknown> {
  const halfDay = input.leaveDuration !== "full-day";
  return {
    employee: input.employee,
    description: input.reason,
    from_date: input.fromDate,
    to_date: input.toDate,
    leave_type: input.leaveType,
    half_day: halfDay,
    half_day_date: halfDay
      ? input.fromDate !== input.toDate
        ? input.halfDayDate
        : input.fromDate
      : undefined,
    ...(hasHalfField && {
      custom_first_halfsecond_half: halfDay
        ? titleCase(input.leaveDuration)
        : "",
    }),
  };
}
