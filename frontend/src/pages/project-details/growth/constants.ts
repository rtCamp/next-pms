import type { SortField, SortState } from "@/components/SortSelector";
import type { GroupColumn } from "@/pages/project-details/shared/types";
import { GROWTH_HELP } from "./help";

export { GROWTH_DETAIL_PARAM as GROWTH_PARAM } from "@/pages/project-details/to-do/constants";

export const GROWTH_DOCTYPE = "PMS Growth Initiative";
export const GROWTH_STATUS_DOCTYPE = "PMS Growth Initiative Status";
export const GROWTH_CATEGORY_DOCTYPE = "PMS Growth Initiative Category";

export const CLIENT_PRIORITIES = ["Low", "Medium", "High"] as const;

/** Each status's dot colour; hard-coded. */
export const STATUS_DOT_CLASS: Record<string, string> = {
  Ideation: "text-ink-gray-4",
  "In Progress": "text-ink-amber-6",
  "On Hold": "text-ink-blue-6",
  Closed: "text-ink-green-6",
};

export type GrowthColumnKey =
  | "activity"
  | "category"
  | "client_priority"
  | "status"
  | "activity_owner"
  | "modified"
  | "closed_status";

const ACTIVITY: GroupColumn<GrowthColumnKey> = {
  key: "activity",
  label: "Activity",
  track: "minmax(0,2.5fr)",
};
const CATEGORY: GroupColumn<GrowthColumnKey> = {
  key: "category",
  label: "Category",
  track: "minmax(0,1.2fr)",
};
const OWNER: GroupColumn<GrowthColumnKey> = {
  key: "activity_owner",
  label: "Owner",
  track: "minmax(0,1.4fr)",
};
const LAST_UPDATED: GroupColumn<GrowthColumnKey> = {
  key: "modified",
  label: "Last updated date",
  track: "minmax(0,1.5fr)",
};

export const OPEN_GROWTH_COLUMNS: GroupColumn<GrowthColumnKey>[] = [
  ACTIVITY,
  CATEGORY,
  {
    key: "client_priority",
    label: "Priority for client",
    track: "minmax(0,1.2fr)",
  },
  { key: "status", label: "Status", track: "minmax(0,1.2fr)" },
  OWNER,
  LAST_UPDATED,
];

export const CLOSED_GROWTH_COLUMNS: GroupColumn<GrowthColumnKey>[] = [
  ACTIVITY,
  CATEGORY,
  OWNER,
  LAST_UPDATED,
  {
    key: "closed_status",
    label: "Closed status",
    track: "minmax(0,1.2fr)",
    help: GROWTH_HELP.closedStatus,
  },
];

export const GROWTH_SORT_FIELDS: SortField[] = [
  { field: "modified", label: "Last updated on" },
  { field: "activity", label: "Activity" },
  { field: "status", label: "Status" },
  { field: "category", label: "Category" },
  { field: "client_priority", label: "Priority for client" },
];

export const DEFAULT_GROWTH_SORT: SortState = {
  field: "modified",
  order: "desc",
};

export const GROWTH_LIST_FIELDS = [
  "name",
  "project",
  "activity",
  "category",
  "client_priority",
  "status",
  "is_closed",
  "closed_status",
  "activity_owner",
  "ideation_owner",
  "modified",
];

/** The fields an update holds besides its audit fields. */
export const GROWTH_UPDATE_FIELDS = [
  "status",
  "closed_status",
  "client_priority",
  "billable_outcome",
  "note",
] as const;

export const GROWTH_LIST_LIMIT = 500;

export const EDIT_LOG_NOTE =
  "To change status, priority or billable outcome, add a new update instead.";
