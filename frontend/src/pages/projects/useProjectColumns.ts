import { computed } from "vue";
import type {
  ColumnLayout,
  ListTableColumnOption,
} from "@/components/ListTable";
import {
  columnLayoutParams,
  useColumnLayout,
} from "@/composables/useColumnLayout";
import { useSession } from "@/session";
import {
  BURN_COLUMN_KEYS,
  COLUMN_ORDER_PARAM,
  COLUMN_WIDTHS_PARAM,
  DEFAULT_PINNED_COLUMNS,
  MAX_PINNED_COLUMNS,
  PINNED_COLUMNS_PARAM,
  PROJECT_LIST_COLUMNS,
} from "./constants";
import { PROJECT_LIST_HELP } from "./help";
import type { ProjectListColumn } from "./types";

export type { ColumnLayout };

export const DEFAULT_COLUMN_ORDER: string[] = PROJECT_LIST_COLUMNS.filter(
  (column) => !column.defaultHidden,
).map((column) => column.key);

const HELP = PROJECT_LIST_HELP as Partial<
  Record<string, ProjectListColumn["help"]>
>;
const COLUMN_BY_KEY = new Map<string, ProjectListColumn>(
  PROJECT_LIST_COLUMNS.map((column) => [
    column.key,
    { ...column, help: HELP[column.key] },
  ]),
);
const KNOWN_KEYS: ReadonlySet<string> = new Set(COLUMN_BY_KEY.keys());

const LAYOUT_OPTIONS = {
  keys: [...KNOWN_KEYS],
  defaultOrder: DEFAULT_COLUMN_ORDER,
  defaultPinned: DEFAULT_PINNED_COLUMNS,
  maxPinned: MAX_PINNED_COLUMNS,
  params: {
    order: COLUMN_ORDER_PARAM,
    pinned: PINNED_COLUMNS_PARAM,
    widths: COLUMN_WIDTHS_PARAM,
  },
};

/** The known column keys in a saved list. */
export function parseKeys(value: unknown): string[] {
  const raw = Array.isArray(value) ? value : String(value ?? "").split(",");
  const seen = new Set<string>();
  return raw.map(String).filter((key) => {
    if (!KNOWN_KEYS.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** A layout as query params; the default order, pins or widths leave theirs out. */
export function layoutParams(layout: Partial<ColumnLayout>) {
  return columnLayoutParams(layout, LAYOUT_OPTIONS);
}

/**
 * Which columns the project list shows, in what order, which are pinned to the left and
 * the widths set by dragging, kept in the `columnOrder`, `pinned` and `widths` query
 * params. Pinned columns come first, in the order they were pinned.
 */
export function useProjectColumns() {
  const session = useSession();
  const layout = useColumnLayout({
    ...LAYOUT_OPTIONS,
    visible: (key) =>
      session.can("view_cost_and_invoice_burn") || !BURN_COLUMN_KEYS.has(key),
  });

  const columns = computed<ProjectListColumn[]>(() =>
    layout.keys.value.flatMap((key) => COLUMN_BY_KEY.get(key) ?? []),
  );

  /** Shown columns in display order, then the hidden ones, for More → Columns. */
  const columnOptions = computed<ListTableColumnOption[]>(() => {
    const shown = new Set(layout.keys.value);
    const pinned = new Set(layout.pinned.value);
    const hidden = PROJECT_LIST_COLUMNS.filter(
      (column) =>
        !shown.has(column.key) &&
        (session.can("view_cost_and_invoice_burn") ||
          !BURN_COLUMN_KEYS.has(column.key)),
    );
    return [...columns.value, ...hidden].map((column) => ({
      key: column.key,
      label: column.label,
      shown: shown.has(column.key),
      pinned: pinned.has(column.key),
      required: column.required,
    }));
  });

  function toggle(key: string) {
    if (layout.order.value.includes(key)) layout.hide(key);
    else layout.show(key);
  }

  return { ...layout, columns, columnOptions, toggle };
}
