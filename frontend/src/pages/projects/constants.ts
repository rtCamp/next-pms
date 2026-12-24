import type { SortState } from "@/components/SortSelector";
import type { ProjectListColumn, ProjectStatus, RagStatus } from "./types";

export const PROJECTS_VIEW_METHOD =
  "next_pms.next_projects.api.project.get_projects_view";

export const PROJECT_LIST_PAGE_SIZE = 20;

/** The kanban loads every matching project in one request. */
export const KANBAN_PROJECT_LIMIT = 10000;

export const DEFAULT_PROJECT_SORT: SortState = {
  field: "modified",
  order: "desc",
};

/** Sorts that need a currency, since the server converts the amounts into it. */
export const MONETARY_SORT_FIELDS = ["burn_rate_per_week", "total_budget"];

/** Advanced filter fields that are Project child tables, as their `[doctype, field]`. */
export const CHILD_TABLE_FILTER_FIELDS: Record<string, [string, string]> = {
  delivery_accelerators: [
    "Project Delivery Accelerator",
    "delivery_accelerator",
  ],
};

export const RAG_STATUSES: RagStatus[] = ["red", "amber", "green"];

export const RAG_OPTIONS = [
  { label: "Green", value: "green" },
  { label: "Amber", value: "amber" },
  { label: "Red", value: "red" },
];

export const PROJECT_STATUS_OPTIONS: {
  label: string;
  value: ProjectStatus | "";
}[] = [
  { label: "All statuses", value: "" },
  { label: "Open", value: "Open" },
  { label: "Completed", value: "Completed" },
  { label: "Cancelled", value: "Cancelled" },
];

/** Billing types in sentence case, keyed by their stored value. */
export const BILLING_TYPE_LABELS: Record<string, string> = {
  "Non-Billable": "Non-Billable",
  "Fixed Cost": "Fixed cost",
  Retainer: "Retainer",
  "Time and Material": "Time and material",
};

export const BILLING_TYPE_OPTIONS = Object.entries(BILLING_TYPE_LABELS).map(
  ([value, label]) => ({ label, value }),
);

/** The query params a saved view stores, besides its column layout. */
export const FILTER_PARAM_KEYS = [
  "search",
  "rag",
  "phase",
  "status",
  "advanced",
  "currency",
  "sortField",
  "sortOrder",
] as const;

/** Query params holding the list's column layout, as the view saves it. */
export const COLUMN_ORDER_PARAM = "columnOrder";
export const PINNED_COLUMNS_PARAM = "pinned";

export const MAX_PINNED_COLUMNS = 3;

export const PIN_LIMIT_TOOLTIP = `You can pin up to ${MAX_PINNED_COLUMNS} columns`;

export const PROJECT_LIST_COLUMNS: ProjectListColumn[] = [
  {
    key: "name",
    label: "Project name",
    width: "300px",
    sortField: "project_name",
  },
  {
    key: "phase",
    label: "Phase",
    width: "150px",
    sortField: "custom_project_phase",
  },
  {
    // Right-aligned columns are wider than the board's, for the info icon and pin menu
    // it doesn't have.
    key: "burn_rate_per_week",
    label: "Burn rate/week",
    width: "160px",
    cellClass: "justify-end tabular-nums",
    align: "end",
    sortField: "burn_rate_per_week",
  },
  {
    key: "cost_burn_percent",
    label: "Cost burn",
    width: "180px",
    cellClass: "pl-4",
    sortField: "cost_burn_percent",
  },
  {
    key: "total_budget",
    label: "Total budget",
    width: "150px",
    cellClass: "justify-end tabular-nums",
    align: "end",
    sortField: "total_budget",
  },
  {
    key: "profit_margin",
    label: "Profit margin",
    width: "150px",
    cellClass: "justify-end tabular-nums",
    align: "end",
    sortField: "profit_margin",
  },
  {
    key: "start_date",
    label: "Start date",
    width: "130px",
    cellClass: "pl-4 tabular-nums",
    sortField: "expected_start_date",
  },
  {
    key: "next_milestone",
    label: "Next milestone",
    width: "150px",
    cellClass: "tabular-nums",
    sortField: "custom_next_milestone",
  },
  {
    key: "end_date",
    label: "End date",
    width: "130px",
    cellClass: "tabular-nums",
    sortField: "expected_end_date",
  },
  {
    key: "project_manager",
    label: "Project manager",
    width: "190px",
    sortField: "custom_project_manager_name",
  },
  {
    key: "engineering_manager",
    label: "Lead engineer",
    width: "190px",
    sortField: "custom_engineering_manager_name",
  },
  {
    key: "project_type",
    label: "Project type",
    width: "130px",
    sortField: "project_type",
    defaultHidden: true,
  },
  {
    key: "customer",
    label: "Client",
    width: "190px",
    sortField: "customer",
  },
  {
    key: "contract_end_date",
    label: "Contract end date",
    width: "170px",
    cellClass: "tabular-nums",
    sortField: "contract_end_date",
  },
  {
    key: "lifetime_value_to_date",
    label: "Lifetime value to date",
    width: "170px",
    cellClass: "justify-end tabular-nums",
    align: "end",
    defaultHidden: true,
  },
  {
    key: "client_poc_name",
    label: "Client POC",
    width: "180px",
    defaultHidden: true,
  },
];

/** Columns and sort fields only those who can see cost and invoice burn get. */
export const BURN_COLUMN_KEYS: ReadonlySet<string> = new Set([
  "cost_burn_percent",
]);

export const PROJECT_SORT_FIELDS = [
  { field: "project_name", label: "Project name" },
  { field: "custom_project_phase", label: "Phase" },
  { field: "burn_rate_per_week", label: "Burn rate/week" },
  { field: "cost_burn_percent", label: "Cost burn" },
  { field: "total_budget", label: "Total budget" },
  { field: "profit_margin", label: "Profit margin" },
  { field: "expected_start_date", label: "Start date" },
  { field: "custom_next_milestone", label: "Next milestone" },
  { field: "expected_end_date", label: "End date" },
  { field: "custom_project_manager_name", label: "Project manager" },
  { field: "custom_engineering_manager_name", label: "Lead engineer" },
  { field: "project_type", label: "Project type" },
  { field: "customer", label: "Client" },
  { field: "contract_end_date", label: "Contract end date" },
  { field: "modified", label: "Last Updated On" },
];

export const KANBAN_COLUMN_WIDTH = 296;

/** A press that moves further than this is a drag, not a click on the card. */
export const CLICK_DRAG_THRESHOLD_PX = 5;
