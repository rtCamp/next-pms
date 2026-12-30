import { computed } from "vue";
import type {
  ListTableColumn,
  ListTableColumnOption,
} from "@/components/ListTable";
import { useColumnLayout } from "@/composables/useColumnLayout";
import {
  DEFAULT_PINNED_TASK_COLUMNS,
  MAX_PINNED_TASK_COLUMNS,
  TASK_ACTIONS_COLUMN,
  TASK_LAYOUT_PARAMS,
  TASK_LIST_COLUMNS,
} from "./constants";
import { TASK_LIST_HELP } from "./help";

const KEYS = TASK_LIST_COLUMNS.map((column) => column.key);

const COLUMN_BY_KEY = new Map<string, ListTableColumn>(
  TASK_LIST_COLUMNS.map((column) => [
    column.key,
    column.key === "status"
      ? { ...column, help: TASK_LIST_HELP.status }
      : column,
  ]),
);

/**
 * Which data columns the task list shows, in what order, which are pinned and their
 * dragged widths, kept in the `columnOrder`, `pinned` and `widths` query params. The
 * row controls always come last.
 */
export function useTaskColumns() {
  const layout = useColumnLayout({
    keys: KEYS,
    defaultOrder: KEYS,
    defaultPinned: DEFAULT_PINNED_TASK_COLUMNS,
    maxPinned: MAX_PINNED_TASK_COLUMNS,
    params: TASK_LAYOUT_PARAMS,
  });

  const columns = computed<ListTableColumn[]>(() => [
    ...layout.keys.value.flatMap((key) => COLUMN_BY_KEY.get(key) ?? []),
    TASK_ACTIONS_COLUMN,
  ]);

  /** Shown columns in display order, then the hidden ones, for More → Columns. */
  const columnOptions = computed<ListTableColumnOption[]>(() => {
    const shown = new Set(layout.keys.value);
    const pinned = new Set(layout.pinned.value);
    return [
      ...layout.keys.value,
      ...KEYS.filter((key) => !shown.has(key)),
    ].flatMap((key) => {
      const column = COLUMN_BY_KEY.get(key);
      if (!column) return [];
      return {
        key,
        label: column.label,
        shown: shown.has(key),
        pinned: pinned.has(key),
        required: column.required,
      };
    });
  });

  function toggle(key: string) {
    if (layout.order.value.includes(key)) layout.hide(key);
    else layout.show(key);
  }

  return { ...layout, columns, columnOptions, toggle };
}
