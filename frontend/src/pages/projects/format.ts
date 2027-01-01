import { dayjs } from "frappe-ui";
import { formatCurrency } from "@/utils/format";

/** A `YYYY-MM-DD` date as "Sep 4, 2026", always with the year. */
export function formatFullDate(isoDate: string): string {
  return dayjs(isoDate, "YYYY-MM-DD").format("MMM D, YYYY");
}

/** An amount in whole units of its currency, e.g. "₹1,20,000". */
export function formatWholeAmount(
  value: number,
  currencyCode?: string | null,
): string {
  return formatCurrency(Math.round(value), currencyCode).replace(
    /[.,]00(?=\D*$)/,
    "",
  );
}
