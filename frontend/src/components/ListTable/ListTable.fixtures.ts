import type {
  ListTableColumn,
  ListTableColumnOption,
  ListTableSortField,
} from "./types";

export interface SampleRow {
  id: string;
  name: string;
  owner: string;
  status: string;
  hours: number;
}

export const COLUMNS: ListTableColumn[] = [
  { key: "name", label: "Name", sortField: "name", required: true },
  {
    key: "owner",
    label: "Owner",
    sortField: "owner",
    help: { title: "Owner", summary: "Who answers for the work." },
  },
  { key: "status", label: "Status", sortField: "status" },
  {
    key: "hours",
    label: "Hours",
    sortField: "hours",
    align: "end",
    sortDisabledReason: "Pick a currency to sort by hours",
  },
];

export const ACTIONS_COLUMN: ListTableColumn = {
  key: "actions",
  label: "",
  srLabel: "Row actions",
  align: "end",
  fixedWidth: "max-content",
  required: true,
};

export const ROWS: SampleRow[] = [
  {
    id: "1",
    name: "Homepage hero redesign",
    owner: "Asha Rao",
    status: "Working",
    hours: 12,
  },
  {
    id: "2",
    name: "Checkout rounding fix",
    owner: "Ravi Iyer",
    status: "Overdue",
    hours: 6,
  },
  {
    id: "3",
    name: "Event tracking plan",
    owner: "Mina Das",
    status: "Open",
    hours: 4.5,
  },
  {
    id: "4",
    name: "Push notification opt-in",
    owner: "Asha Rao",
    status: "Completed",
    hours: 8,
  },
];

export const COLUMN_OPTIONS: ListTableColumnOption[] = [
  { key: "name", label: "Name", shown: true, pinned: true, required: true },
  { key: "owner", label: "Owner", shown: true, pinned: false },
  { key: "status", label: "Status", shown: true, pinned: false },
  { key: "hours", label: "Hours", shown: false, pinned: false },
];

export const SORT_FIELDS: ListTableSortField[] = [
  { field: "name", label: "Name" },
  { field: "owner", label: "Owner" },
  { field: "hours", label: "Hours", disabledReason: "Pick a currency first" },
  { field: "modified", label: "Last updated" },
];
