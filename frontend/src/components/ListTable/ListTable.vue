<script setup lang="ts" generic="T">
import { computed, ref, useTemplateRef, watch, type CSSProperties } from "vue";
import { Spinner } from "frappe-ui";
import { List, ListCell, ListHeader, ListRow, ListRows } from "frappe-ui/list";
import { RestrictToHorizontalAxis } from "@dnd-kit/abstract/modifiers";
import {
  Accessibility,
  Feedback,
  PointerActivationConstraints,
  PointerSensor,
} from "@dnd-kit/dom";
import { isSortable } from "@dnd-kit/dom/sortable";
import {
  DragDropProvider,
  type DragDropProviderProps,
  type DragEndEvent,
} from "@dnd-kit/vue";
import { useInfiniteScroll } from "@/composables/useInfiniteScroll";
import { gridTracks } from "./layout";
import ListTableHeaderCell from "./ListTableHeaderCell.vue";
import type {
  ListTableColumn,
  ListTableProps,
  ListTableSortOrder,
} from "./types";

const props = withDefaults(defineProps<ListTableProps<T>>(), {
  pinnedCount: 0,
  maxPinned: 3,
  widths: () => ({}),
  sort: null,
  rowRoute: undefined,
  rowHeight: 40,
  canLoadMore: false,
  loadingMore: false,
});

const emit = defineEmits<{
  /** A header click; the page decides the next sort. */
  sortClick: [column: ListTableColumn];
  setSort: [field: string, order: ListTableSortOrder | null];
  togglePin: [key: string];
  move: [key: string, step: -1 | 1];
  hide: [key: string];
  resize: [key: string, width: number | null];
  /** A header dropped on another's place in its group. */
  reorder: [key: string, target: string];
  loadMore: [];
}>();

defineSlots<{
  cell(props: { row: T; column: ListTableColumn }): unknown;
  /** Shown under the header when there are no rows. */
  empty?(): unknown;
}>();

// A press has to move a few pixels before it drags, so header clicks still sort.
const DRAG_SENSORS: DragDropProviderProps["sensors"] = [
  PointerSensor.configure({
    activationConstraints: [
      new PointerActivationConstraints.Distance({ value: 6 }),
    ],
    // The sort button fills most of the header, and dnd-kit won't start a drag on one.
    preventActivation: () => false,
  }),
];
const DRAG_MODIFIERS: DragDropProviderProps["modifiers"] = [
  RestrictToHorizontalAxis,
];
// dnd-kit's Accessibility plugin makes each header a draggable button (tabindex,
// aria-pressed), which a column header can't be; the header menu's Move left/right
// is the keyboard way to reorder.
const DRAG_PLUGINS: DragDropProviderProps["plugins"] = (defaults) => [
  ...defaults.filter((plugin) => plugin !== Accessibility),
  Feedback.configure({ dropAnimation: null }),
];

const tracks = computed(() => gridTracks(props.columns, props.widths));
const movable = computed(() =>
  props.columns.filter((column) => !column.fixedWidth),
);
const groups = computed(() => ({
  pinned: movable.value.slice(0, props.pinnedCount).map((c) => c.key),
  scrolling: movable.value.slice(props.pinnedCount).map((c) => c.key),
}));

function groupIndex(index: number) {
  return index < props.pinnedCount ? index : index - props.pinnedCount;
}

function canMove(index: number, step: -1 | 1) {
  const group = index < props.pinnedCount ? "pinned" : "scrolling";
  const next = groupIndex(index) + step;
  return next >= 0 && next < groups.value[group].length;
}

function direction(column: ListTableColumn) {
  return column.sortField && props.sort?.field === column.sortField
    ? props.sort.order
    : null;
}

function onDragEnd(event: DragEndEvent) {
  const source = event.operation.source;
  if (event.canceled || !source || !isSortable(source)) return;
  if (source.initialIndex === source.index) return;
  const group = source.group === "pinned" ? "pinned" : "scrolling";
  const target = groups.value[group][source.index];
  if (target) emit("reorder", String(source.id), target);
}

// Pinned cells stick at offsets measured from the header cells' rendered widths.
const header = useTemplateRef<{ $el: HTMLElement }>("header");
const headerWidths = ref<number[]>([]);
watch(
  () => header.value?.$el,
  (element, _, onCleanup) => {
    if (!element) return;
    const measure = () => {
      headerWidths.value = Array.from(
        element.querySelectorAll<HTMLElement>("[role=columnheader]"),
      ).map((cell) => cell.getBoundingClientRect().width);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const cell of Array.from(element.children)) observer.observe(cell);
    measure();
    onCleanup(() => observer.disconnect());
  },
);
watch(
  () => props.columns.map((column) => column.key).join(),
  () => {
    const element = header.value?.$el;
    if (!element) return;
    requestAnimationFrame(() => {
      headerWidths.value = Array.from(
        element.querySelectorAll<HTMLElement>("[role=columnheader]"),
      ).map((cell) => cell.getBoundingClientRect().width);
    });
  },
);

const stickyStyles = computed<(CSSProperties | undefined)[]>(() => {
  let left = 0;
  return props.columns.map((_, index) => {
    if (index >= props.pinnedCount) return undefined;
    const style = { left: `calc(1.25rem + ${left}px)` };
    left += headerWidths.value[index] ?? 0;
    return style;
  });
});

function pinnedClass(index: number, isHeader = false) {
  if (index >= props.pinnedCount) return undefined;
  return [
    "sticky",
    isHeader
      ? "z-20 bg-surface-base"
      : "z-[1] bg-surface-base group-hover/row:bg-surface-gray-1",
    index === 0 &&
      "shadow-[-1.25rem_0_0_0_var(--surface-base)] before:absolute before:inset-y-0 before:right-full before:w-2 before:bg-inherit",
    index === 0 && !isHeader && "before:rounded-l-[10px]",
    index === props.pinnedCount - 1 && "border-r border-outline-gray-2",
  ];
}

const scroller = useTemplateRef<HTMLElement>("scroller");
useInfiniteScroll({
  root: scroller,
  sentinel: useTemplateRef("sentinel"),
  count: () => props.rows.length,
  canLoad: () => props.canLoadMore,
  load: () => emit("loadMore"),
});
</script>

<template>
  <div ref="scroller" class="min-h-0 flex-1 overflow-auto overscroll-x-none">
    <DragDropProvider
      :sensors="DRAG_SENSORS"
      :modifiers="DRAG_MODIFIERS"
      :plugins="DRAG_PLUGINS"
      @drag-end="onDragEnd"
    >
      <List
        :columns="tracks"
        :row-height="rowHeight"
        :aria-label="label"
        class="w-max min-w-full px-3 list-gap-0 list-row-px-2 [&_[data-slot=list-divider]]:z-[2]"
      >
        <ListHeader
          ref="header"
          class="group/header sticky top-0 z-10 bg-surface-base"
        >
          <ListTableHeaderCell
            v-for="(column, index) in columns"
            :key="column.key"
            :class="pinnedClass(index, true)"
            :style="stickyStyles[index]"
            :column="column"
            :direction="direction(column)"
            :pinned="index < pinnedCount"
            :pin-limit="pinnedCount >= maxPinned ? maxPinned : null"
            :group-index="groupIndex(index)"
            :can-move-left="canMove(index, -1)"
            :can-move-right="canMove(index, 1)"
            :has-width="Boolean(widths[column.key])"
            @sort="emit('sortClick', column)"
            @set-sort="
              (order) =>
                column.sortField && emit('setSort', column.sortField, order)
            "
            @toggle-pin="emit('togglePin', column.key)"
            @move="(step) => emit('move', column.key, step)"
            @hide="emit('hide', column.key)"
            @resize="(width) => emit('resize', column.key, width)"
          >
            <template v-if="column.fixedWidth && rows[0]" #sizer>
              <slot name="cell" :row="rows[0]" :column="column" />
            </template>
          </ListTableHeaderCell>
        </ListHeader>
        <ListRows v-slot="{ item }" :items="rows" :row-key="rowKey">
          <ListRow :route="rowRoute?.(item)" class="group/row">
            <ListCell
              v-for="(column, index) in columns"
              :key="column.key"
              class="h-full px-1"
              :class="[
                !column.fixedWidth && '[contain:inline-size]',
                column.align === 'end' && 'justify-end',
                pinnedClass(index),
              ]"
              :style="stickyStyles[index]"
            >
              <slot name="cell" :row="item" :column="column" />
            </ListCell>
          </ListRow>
        </ListRows>
      </List>
    </DragDropProvider>
    <div v-if="rows.length === 0 && $slots.empty" class="sticky left-0">
      <slot name="empty" />
    </div>
    <div ref="sentinel" aria-hidden="true" />
    <div v-if="loadingMore" class="sticky left-0 flex justify-center py-3">
      <Spinner class="size-4" />
    </div>
  </div>
</template>
