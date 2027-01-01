import type {
  ColumnLayout,
  ListTableColumn,
  ListTableSort,
  ListTableSortOrder,
} from "./types";

export const MIN_COLUMN_WIDTH = 60;

/** Keys in display order: pinned ones first, in pin order, then the rest. */
export function displayKeys(layout: Pick<ColumnLayout, "order" | "pinned">) {
  const pinned = layout.pinned.filter((key) => layout.order.includes(key));
  return [...pinned, ...layout.order.filter((key) => !pinned.includes(key))];
}

/**
 * As in Frappe's List (CRM): a column without a set width shares the space, the first
 * at 2fr and the rest at 1fr; a dragged width is that many pixels. With no shared
 * column left, a trailing empty track takes the remaining space.
 */
export function gridTracks(
  columns: ListTableColumn[],
  widths: Record<string, number> = {},
): string[] {
  let shared = 0;
  const tracks = columns.map((column) => {
    if (column.fixedWidth) return column.fixedWidth;
    const width = widths[column.key];
    if (width) return `${width}px`;
    return shared++ === 0 ? "minmax(0, 2fr)" : "minmax(0, 1fr)";
  });
  if (shared === 0) tracks.push("minmax(0, 1fr)");
  return tracks;
}

/** Pins or unpins a column; pinning past `max` does nothing. */
export function togglePin(pinned: string[], key: string, max: number) {
  if (pinned.includes(key)) return pinned.filter((pin) => pin !== key);
  return pinned.length < max ? [...pinned, key] : pinned;
}

/** The keys a column can move among: its own group, pinned or not. */
function groupOf(layout: Pick<ColumnLayout, "order" | "pinned">, key: string) {
  const isPinned = layout.pinned.includes(key);
  return displayKeys(layout).filter(
    (other) => layout.pinned.includes(other) === isPinned,
  );
}

/**
 * Moves a column one place left (`-1`) or right (`1`) within its group. Returns the
 * next layout, or `null` when the column is already at that end.
 */
export function moveColumn(
  layout: Pick<ColumnLayout, "order" | "pinned">,
  key: string,
  step: -1 | 1,
): Pick<ColumnLayout, "order" | "pinned"> | null {
  const group = groupOf(layout, key);
  const index = group.indexOf(key);
  const target = group[index + step];
  if (index < 0 || !target) return null;
  return reorderGroup(layout, key, target);
}

/** Whether a column can move one place in that direction. */
export function canMove(
  layout: Pick<ColumnLayout, "order" | "pinned">,
  key: string,
  step: -1 | 1,
) {
  const group = groupOf(layout, key);
  const index = group.indexOf(key);
  return index >= 0 && Boolean(group[index + step]);
}

/**
 * Drops `key` on `target`'s place, as a header drag does. Columns move only within
 * their pinned or unpinned group, so pinned columns stay on the left.
 */
export function reorderGroup(
  layout: Pick<ColumnLayout, "order" | "pinned">,
  key: string,
  target: string,
): Pick<ColumnLayout, "order" | "pinned"> {
  const group = groupOf(layout, key);
  if (key === target || !group.includes(target)) return layout;
  const next = group.filter((other) => other !== key);
  next.splice(group.indexOf(target), 0, key);
  if (layout.pinned.includes(key)) return { order: layout.order, pinned: next };
  let cursor = 0;
  const order = layout.order.map((other) =>
    layout.pinned.includes(other) ? other : next[cursor++]!,
  );
  return { order, pinned: layout.pinned };
}

/** Shows a hidden column at the end of the table, as the app's Add Column does. */
export function showColumn(order: string[], key: string) {
  return order.includes(key) ? order : [...order, key];
}

export function hideColumn(
  layout: Pick<ColumnLayout, "order" | "pinned">,
  key: string,
): Pick<ColumnLayout, "order" | "pinned"> {
  return {
    order: layout.order.filter((other) => other !== key),
    pinned: layout.pinned.filter((other) => other !== key),
  };
}

/** Widths as a query param: `key:px` pairs joined by commas. */
export function serializeWidths(widths: Record<string, number>) {
  return Object.entries(widths)
    .filter(([, width]) => width > 0)
    .map(([key, width]) => `${key}:${Math.round(width)}`)
    .join(",");
}

export function parseWidths(
  value: string,
  knownKeys: ReadonlySet<string>,
): Record<string, number> {
  const widths: Record<string, number> = {};
  for (const pair of value.split(",")) {
    const [key, raw] = pair.split(":");
    const width = Number(raw);
    if (key && knownKeys.has(key) && Number.isFinite(width) && width > 0) {
      widths[key] = Math.max(MIN_COLUMN_WIDTH, Math.round(width));
    }
  }
  return widths;
}

/** A header click that goes ascending, descending, then back to the default sort. */
export function cycleSort(
  current: ListTableSort | null,
  field: string,
  fallback: ListTableSort,
): ListTableSort {
  if (!current || current.field !== field) return { field, order: "asc" };
  if (current.order === "asc") return { field, order: "desc" };
  return fallback;
}

/** A header click that starts descending and then flips. */
export function flipSort(
  current: ListTableSort | null,
  field: string,
): ListTableSort {
  const order: ListTableSortOrder =
    current?.field === field && current.order === "desc" ? "asc" : "desc";
  return { field, order };
}
