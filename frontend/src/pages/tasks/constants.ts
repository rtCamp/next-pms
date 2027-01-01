import type { ListTableColumn } from "@/components/ListTable";

export const TASK_LIST_PAGE_SIZE = 20;

/** Statuses offered in the status filter (`Template` is left out). */
export const TASK_STATUSES = [
  "Open",
  "Working",
  "Pending Review",
  "Overdue",
  "Completed",
  "Cancelled",
] as const;

export const TASK_STATUS_OPTIONS = TASK_STATUSES.map((status) => ({
  label: status,
  value: status,
}));

export const TASK_PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;

export const TASK_PRIORITY_OPTIONS = TASK_PRIORITIES.map((priority) => ({
  label: priority,
  value: priority,
}));

/** Fields the More menu's Sort panel offers; the list columns' sorts come first. */
export const TASK_SORT_FIELDS = [
  { field: "subject", label: "Subject" },
  { field: "project", label: "Project" },
  { field: "status", label: "Status" },
  { field: "expected_time", label: "Expected time" },
  { field: "priority", label: "Priority" },
  { field: "exp_end_date", label: "Due date" },
  { field: "modified", label: "Last updated" },
] as const;

export const DEFAULT_TASK_SORT = { field: "modified", order: "desc" } as const;

/** Data columns, in default order; the user can hide, pin, move and resize them. */
export const TASK_LIST_COLUMNS = [
  { key: "subject", label: "Subject", sortField: "subject", required: true },
  { key: "project_name", label: "Project", sortField: "project" },
  { key: "status", label: "Status", sortField: "status" },
  { key: "expected_time", label: "Expected time", sortField: "expected_time" },
  { key: "priority", label: "Priority", sortField: "priority" },
  { key: "exp_end_date", label: "Due date", sortField: "exp_end_date" },
] as const satisfies readonly ListTableColumn[];

/** The row controls (Add time, star, row menu), sized to their buttons and always last. */
export const TASK_ACTIONS_COLUMN: ListTableColumn = {
  key: "actions",
  label: "",
  srLabel: "Row actions",
  align: "end",
  fixedWidth: "max-content",
  required: true,
};

export const TASK_LAYOUT_PARAMS = {
  order: "columnOrder",
  pinned: "pinned",
  widths: "widths",
};

export const DEFAULT_PINNED_TASK_COLUMNS = ["subject"];

export const MAX_PINNED_TASK_COLUMNS = 3;
