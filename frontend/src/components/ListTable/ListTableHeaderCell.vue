<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import { ContextMenu, Tooltip } from "frappe-ui";
import type { ContextMenuOptions } from "frappe-ui";
import { useSortable } from "@dnd-kit/vue/sortable";
import { InfoHoverCard } from "@/components/InfoHoverCard";
import { MIN_COLUMN_WIDTH } from "./layout";
import type { ListTableColumn, ListTableSortOrder } from "./types";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  column: ListTableColumn;
  direction: ListTableSortOrder | null;
  pinned: boolean;
  /** The pin limit is reached, so this unpinned column can't be pinned. */
  pinLimit: number | null;
  /** Position within its pinned or scrolling group, for dragging. */
  groupIndex: number;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  /** A width set by dragging, which Reset width clears. */
  hasWidth: boolean;
}>();

const emit = defineEmits<{
  sort: [];
  setSort: [order: ListTableSortOrder | null];
  togglePin: [];
  move: [step: -1 | 1];
  hide: [];
  /** A width while dragging the edge, `null` to reset it. */
  resize: [width: number | null];
}>();

const sortable = computed(() => Boolean(props.column.sortField));
const sortDisabled = computed(() => Boolean(props.column.sortDisabledReason));
const fixed = computed(() => Boolean(props.column.fixedWidth));

const ariaSort = computed(() => {
  if (!sortable.value) return undefined;
  if (!props.direction) return "none";
  return props.direction === "asc" ? "ascending" : "descending";
});

const sortIcon = computed(() => {
  if (props.direction === "asc") return "lucide-arrow-up";
  if (props.direction === "desc") return "lucide-arrow-down";
  return "lucide-arrow-up-down";
});

const menu = computed<ContextMenuOptions>(() => {
  const sortItems = sortable.value
    ? [
        {
          label: "Sort ascending",
          icon: "lucide-arrow-up",
          selected: props.direction === "asc",
          disabled: sortDisabled.value,
          onClick: () => emit("setSort", "asc"),
        },
        {
          label: "Sort descending",
          icon: "lucide-arrow-down",
          selected: props.direction === "desc",
          disabled: sortDisabled.value,
          onClick: () => emit("setSort", "desc"),
        },
        {
          label: "Remove sort",
          icon: "lucide-x",
          disabled: !props.direction,
          onClick: () => emit("setSort", null),
        },
      ]
    : [];
  const pinBlocked = !props.pinned && props.pinLimit !== null;
  return [
    ...(sortItems.length
      ? [{ group: "Sort", hideLabel: true, options: sortItems }]
      : []),
    {
      group: "Layout",
      hideLabel: true,
      options: [
        {
          label: props.pinned ? "Unpin column" : "Pin column",
          icon: props.pinned ? "lucide-pin-off" : "lucide-pin",
          disabled: pinBlocked,
          description: pinBlocked
            ? `You can pin up to ${props.pinLimit} columns`
            : undefined,
          onClick: () => emit("togglePin"),
        },
        {
          label: "Reset width",
          icon: "lucide-move-horizontal",
          disabled: !props.hasWidth,
          onClick: () => emit("resize", null),
        },
      ],
    },
    {
      group: "Move",
      hideLabel: true,
      options: [
        {
          label: "Move left",
          icon: "lucide-arrow-left",
          disabled: !props.canMoveLeft,
          onClick: () => emit("move", -1),
        },
        {
          label: "Move right",
          icon: "lucide-arrow-right",
          disabled: !props.canMoveRight,
          onClick: () => emit("move", 1),
        },
      ],
    },
    {
      group: "Hide",
      hideLabel: true,
      options: [
        {
          label: "Hide column",
          icon: "lucide-eye-off",
          disabled: Boolean(props.column.required),
          onClick: () => emit("hide"),
        },
      ],
    },
  ];
});

const header = useTemplateRef("header");
const group = computed(() => (props.pinned ? "pinned" : "scrolling"));
const { isDragging } = useSortable({
  id: () => props.column.key,
  index: () => props.groupIndex,
  group,
  type: group,
  accept: group,
  disabled: fixed,
  element: header,
});

const resizing = ref(false);

function startResize(event: PointerEvent) {
  const cell = header.value;
  if (!cell) return;
  const startX = event.clientX;
  const startWidth = cell.getBoundingClientRect().width;
  resizing.value = true;
  const move = (moveEvent: PointerEvent) => {
    const width = Math.max(
      MIN_COLUMN_WIDTH,
      Math.round(startWidth + moveEvent.clientX - startX),
    );
    emit("resize", width);
  };
  const end = () => {
    resizing.value = false;
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
}

function sort() {
  if (!sortDisabled.value) emit("sort");
}
</script>

<template>
  <div
    v-if="fixed"
    v-bind="$attrs"
    role="columnheader"
    class="flex h-full min-w-0 items-center px-1"
  >
    <span class="sr-only">{{ column.srLabel ?? column.label }}</span>
    <!-- Each row is its own grid, so the header takes the cells' width from a copy. -->
    <div class="invisible h-0 overflow-hidden" aria-hidden="true" inert>
      <slot name="sizer" />
    </div>
  </div>
  <ContextMenu v-else :options="menu">
    <div
      ref="header"
      v-bind="$attrs"
      role="columnheader"
      :aria-sort="ariaSort"
      class="relative flex h-full min-w-0 cursor-grab items-center gap-1 px-1 select-none"
      :class="[
        column.align === 'end' && 'justify-end',
        isDragging && 'opacity-50',
      ]"
    >
      <span
        v-if="pinned"
        class="lucide-pin size-3 shrink-0 text-ink-gray-4"
        aria-hidden="true"
      />
      <Tooltip
        v-if="sortable"
        :text="column.sortDisabledReason ?? `Sort by ${column.label}`"
      >
        <!-- eslint-disable vue/no-restricted-v-bind -- stays hoverable so the tooltip says why -->
        <button
          type="button"
          class="group/sort flex h-7 min-w-0 items-center gap-1 rounded-1 text-sm text-ink-gray-5 hover:text-ink-gray-7 focus-visible:ring focus-visible:ring-outline-gray-3 focus-visible:outline-none"
          :class="[
            direction && 'text-ink-gray-8',
            sortDisabled && 'cursor-not-allowed text-ink-gray-4',
          ]"
          :aria-disabled="sortDisabled || undefined"
          @click="sort"
        >
          <!-- eslint-enable vue/no-restricted-v-bind -->
          <span class="truncate">{{ column.label }}</span>
          <span
            v-if="!sortDisabled"
            class="size-3.5 shrink-0 transition-opacity"
            :class="[
              sortIcon,
              direction
                ? 'opacity-100'
                : 'opacity-0 group-hover/sort:opacity-100 group-focus-visible/sort:opacity-100',
            ]"
            aria-hidden="true"
          />
        </button>
      </Tooltip>
      <span v-else class="flex h-7 min-w-0 items-center text-sm">
        <span class="truncate">{{ column.label }}</span>
      </span>
      <InfoHoverCard v-if="column.help" :help="column.help" />
      <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- a pointer-only affordance; Reset width is in the column menu -->
      <span
        class="absolute inset-y-0 -right-1 z-10 flex w-2 cursor-col-resize items-center justify-center"
        title="Drag to resize, double-click to reset"
        aria-hidden="true"
        @pointerdown.stop.prevent="startResize"
        @dblclick.stop.prevent="emit('resize', null)"
      >
        <span
          class="h-4 border-l transition-opacity"
          :class="
            resizing
              ? 'border-outline-gray-4 opacity-100'
              : 'border-outline-gray-2 opacity-0 group-hover/header:opacity-100 hover:border-outline-gray-4 hover:opacity-100'
          "
        />
      </span>
    </div>
  </ContextMenu>
</template>
