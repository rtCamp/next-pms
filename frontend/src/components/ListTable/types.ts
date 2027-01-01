import type { RouteLocationRaw } from "vue-router";
import type { FieldHelp } from "@/components/InfoHoverCard";

export type ListTableSortOrder = "asc" | "desc";

export interface ListTableSort {
  field: string;
  order: ListTableSortOrder;
}

/** A column the table can show. */
export interface ListTableColumn {
  key: string;
  label: string;
  /** The sort field a header click sorts by; without one the header doesn't sort. */
  sortField?: string;
  /** Why the column can't be sorted right now, shown as the header's tooltip. */
  sortDisabledReason?: string;
  /** The info card beside the label. */
  help?: FieldHelp;
  align?: "start" | "end";
  /** The column can't be hidden. */
  required?: boolean;
  /**
   * A trailing column of row controls: always last, never moved, pinned, sorted or
   * resized, with this CSS width.
   */
  fixedWidth?: string;
  /** Heading for screen readers when `label` is empty, e.g. "Actions". */
  srLabel?: string;
}

/** Which columns show, in what order, which are pinned and the widths set by dragging. */
export interface ColumnLayout {
  /** Shown column keys, pinned ones included, in their unpinned order. */
  order: string[];
  /** Pinned column keys, in the order they were pinned. */
  pinned: string[];
  /** Widths in pixels set by dragging a header's edge, by column key. */
  widths: Record<string, number>;
}

export interface ListTableProps<T> {
  /** The shown columns in display order: pinned, then scrolling, then fixed ones. */
  columns: ListTableColumn[];
  /** How many of the first `columns` are pinned to the left. */
  pinnedCount?: number;
  maxPinned?: number;
  widths?: Record<string, number>;
  sort?: ListTableSort | null;
  rows: T[];
  rowKey: (row: T) => string;
  /** Makes each row a link, as in Frappe CRM's list. */
  rowRoute?: (row: T) => RouteLocationRaw;
  /** The table's accessible name. */
  label: string;
  rowHeight?: number;
  /** Another page can be loaded when the end of the list scrolls into view. */
  canLoadMore?: boolean;
  /** The next page is loading. */
  loadingMore?: boolean;
}

/** An item in the More menu's Columns panel. */
export interface ListTableColumnOption {
  key: string;
  label: string;
  shown: boolean;
  pinned: boolean;
  required?: boolean;
}

/** An item in the More menu's Sort panel. */
export interface ListTableSortField {
  field: string;
  label: string;
  /** Why the field can't be picked right now. */
  disabledReason?: string;
}

/** The text search's operator: `like` matches part of the text, `equals` all of it. */
export type ListTableSearchOperator = "like" | "equals";
