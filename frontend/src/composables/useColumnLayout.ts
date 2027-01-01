import { computed } from "vue";
import { useRoute } from "vue-router";
import {
  displayKeys,
  hideColumn,
  moveColumn,
  parseWidths,
  reorderGroup,
  serializeWidths,
  showColumn,
  togglePin,
  type ColumnLayout,
} from "@/components/ListTable";
import { useQueryPatch } from "@/composables/useQueryPatch";
import { parseColumnKeys, queryString } from "@/utils/query";

export interface ColumnLayoutOptions {
  /** Every column key the table knows. */
  keys: readonly string[];
  defaultOrder: readonly string[];
  /** Columns pinned until the user changes the pins. */
  defaultPinned?: readonly string[];
  maxPinned: number;
  /** Query params the layout is kept in. */
  params: { order: string; pinned: string; widths: string };
  /** Keys the user may see; the others are dropped from every part of the layout. */
  visible?: (key: string) => boolean;
}

/** The pinned param's value for "no pins", since an empty param means the default pins. */
export const NO_PINS = "none";

/** The layout's query params; the default order, pins or widths leave theirs empty. */
export function columnLayoutParams(
  layout: Partial<ColumnLayout>,
  options: Pick<
    ColumnLayoutOptions,
    "defaultOrder" | "defaultPinned" | "params"
  >,
) {
  const params: Record<string, string> = {};
  if (layout.order) {
    params[options.params.order] =
      layout.order.join(",") === options.defaultOrder.join(",")
        ? ""
        : layout.order.join(",");
  }
  if (layout.pinned) {
    const defaults = options.defaultPinned ?? [];
    params[options.params.pinned] =
      layout.pinned.join(",") === defaults.join(",")
        ? ""
        : layout.pinned.join(",") || NO_PINS;
  }
  if (layout.widths) {
    params[options.params.widths] = serializeWidths(layout.widths);
  }
  return params;
}

/**
 * A table's column layout (order, pins, widths) kept in the route query, so a reload,
 * a shared link or a saved view restores it.
 */
export function useColumnLayout(options: ColumnLayoutOptions) {
  const route = useRoute();
  const patchQuery = useQueryPatch();
  const known: ReadonlySet<string> = new Set(options.keys);
  const visible = (keys: readonly string[]) =>
    options.visible ? keys.filter(options.visible) : [...keys];

  const order = computed(() => {
    const keys = parseColumnKeys(
      queryString(route.query[options.params.order]),
      known,
    );
    return visible(keys.length > 0 ? keys : options.defaultOrder);
  });
  const pinned = computed(() => {
    const raw = queryString(route.query[options.params.pinned]);
    const keys = raw
      ? parseColumnKeys(raw, known)
      : [...(options.defaultPinned ?? [])];
    return visible(keys).filter((key) => order.value.includes(key));
  });
  const widths = computed(() =>
    parseWidths(queryString(route.query[options.params.widths]), known),
  );
  const keys = computed(() =>
    displayKeys({ order: order.value, pinned: pinned.value }),
  );
  const isDefault = computed(
    () =>
      pinned.value.join(",") ===
        visible(options.defaultPinned ?? []).join(",") &&
      Object.keys(widths.value).length === 0 &&
      order.value.join(",") === visible(options.defaultOrder).join(","),
  );

  function setLayout(layout: Partial<ColumnLayout>) {
    return patchQuery(columnLayoutParams(layout, options));
  }

  const current = () => ({ order: order.value, pinned: pinned.value });

  return {
    order,
    pinned,
    widths,
    /** Shown keys in display order. */
    keys,
    isDefault,
    setLayout,
    togglePin: (key: string) =>
      setLayout({ pinned: togglePin(pinned.value, key, options.maxPinned) }),
    move: (key: string, step: -1 | 1) => {
      const next = moveColumn(current(), key, step);
      if (next) setLayout(next);
    },
    reorder: (key: string, target: string) =>
      setLayout(reorderGroup(current(), key, target)),
    show: (key: string) => setLayout({ order: showColumn(order.value, key) }),
    hide: (key: string) => setLayout(hideColumn(current(), key)),
    resize: (key: string, width: number | null) => {
      const next = { ...widths.value };
      if (width) next[key] = width;
      else delete next[key];
      setLayout({ widths: next });
    },
    reset: () =>
      setLayout({
        order: [...options.defaultOrder],
        pinned: [...(options.defaultPinned ?? [])],
        widths: {},
      }),
  };
}

export type ColumnLayoutState = ReturnType<typeof useColumnLayout>;
