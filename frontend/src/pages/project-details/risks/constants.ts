import type { SortField, SortState } from "@/components/SortSelector";
import type { GroupColumn } from "@/pages/project-details/shared/types";
import { formatProjectDate } from "@/utils/date";

export const RISK_DOCTYPE = "Risk";
export const RISK_CATEGORY_DOCTYPE = "Risk Category";

/** The open risk on the Risks tab: absent for the list. */
export const RISK_PARAM = "risk";

/** The Risk Status and Risk Level masters aren't read. */
export const RISK_STATUSES = [
  "To-do",
  "In Progress",
  "Escalated",
  "Blocked",
  "Mitigated",
] as const;
export const RISK_LEVELS = ["Low", "Medium", "High"] as const;

/** The status that moves a risk to the "Mitigated risk" group. */
export const MITIGATED_STATUS = "Mitigated";

/** Each status's dot colour. */
export const STATUS_DOT_CLASS: Record<string, string> = {
  "To-do": "bg-surface-gray-6",
  "In Progress": "bg-surface-amber-6",
  Escalated: "bg-surface-blue-6",
  Blocked: "bg-surface-red-6",
  Mitigated: "bg-surface-green-6",
};

export type RiskColumnKey =
  | "risk_category"
  | "summary"
  | "risk_owner"
  | "risk_level"
  | "status"
  | "creation"
  | "mitigated_on";

/** A risk's date as the list prints it. */
function dateText(value: unknown): string {
  return typeof value === "string" ? formatProjectDate(value.slice(0, 10)) : "";
}

export const OPEN_RISK_COLUMNS: GroupColumn<RiskColumnKey>[] = [
  { key: "risk_category", label: "Risk category", track: "minmax(0,1.2fr)" },
  { key: "summary", label: "Risk summary", track: "minmax(0,3fr)" },
  { key: "risk_owner", label: "Risk owner", track: "minmax(0,1.4fr)" },
  {
    key: "risk_level",
    label: "Risk level",
    track: "minmax(max-content,1fr)",
    fit: (risk) => String(risk.risk_level ?? "—"),
  },
  { key: "status", label: "Status", track: "minmax(0,1.2fr)" },
  {
    key: "creation",
    label: "Created on",
    track: "minmax(max-content,1fr)",
    fit: (risk) => dateText(risk.creation),
  },
];

export const MITIGATED_RISK_COLUMNS: GroupColumn<RiskColumnKey>[] = [
  ...OPEN_RISK_COLUMNS,
  {
    key: "mitigated_on",
    label: "Mitigated on",
    track: "minmax(max-content,1fr)",
    fit: (risk) => dateText(risk.mitigated_on),
  },
];

export const RISK_SORT_FIELDS: SortField[] = [
  { field: "modified", label: "Last updated on" },
  { field: "creation", label: "Created on" },
  { field: "status", label: "Status" },
  { field: "risk_category", label: "Risk category" },
  { field: "risk_level", label: "Risk level" },
];

export const DEFAULT_RISK_SORT: SortState = {
  field: "modified",
  order: "desc",
};

export const RISK_LIST_FIELDS = [
  "name",
  "project",
  "risk_category",
  "risk_level",
  "status",
  "summary",
  "owner",
  "risk_owner",
  "creation",
  "mitigated_on",
];

/** The fields an update holds besides its audit fields. */
export const RISK_UPDATE_FIELDS = ["status", "risk_level", "note"] as const;

export const RISK_LIST_LIMIT = 500;
export const RISK_CATEGORY_LIMIT = 100;

export const EMPLOYEE_LIST_METHOD =
  "next_pms.timesheet.api.employee.get_employee_list";

export const EDIT_LOG_NOTE =
  "To change status or risk level, add a new risk update instead.";
