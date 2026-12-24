<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import { Dropdown, Tooltip } from "frappe-ui";
import { useSortable } from "@dnd-kit/vue/sortable";
import { InfoHoverCard, type FieldHelp } from "@/components/InfoHoverCard";
import type { SortOrder } from "@/components/SortSelector";
import { PIN_LIMIT_TOOLTIP } from "./constants";
import { CURRENCY_SORT_TOOLTIP, PROJECT_LIST_HELP } from "./help";
import type { ProjectListColumn } from "./types";

const props = defineProps<{
  column: ProjectListColumn;
  pinned: boolean;
  /** The pin limit is reached, so this unpinned column can't be pinned. */
  pinLimit: boolean;
  direction: SortOrder | null;
  /** A sort on an amount needs a currency. */
  sortDisabled: boolean;
  /** Position among the headers of its group; pinned and scrolling headers reorder apart. */
  groupIndex: number;
}>();

const emit = defineEmits<{ sort: []; togglePin: [] }>();

const help = computed(
  () =>
    (PROJECT_LIST_HELP as Partial<Record<string, FieldHelp>>)[props.column.key],
);

const ariaSort = computed(() => {
  if (!props.column.sortField) return undefined;
  if (!props.direction) return "none";
  return props.direction === "asc" ? "ascending" : "descending";
});

const pinOptions = computed(() => [
  {
    label: props.pinned ? "Unpin column" : "Pin column",
    icon: props.pinned ? "lucide-pin-off" : "lucide-pin",
    disabled: props.pinLimit,
    description: props.pinLimit ? PIN_LIMIT_TOOLTIP : undefined,
    onClick: () => emit("togglePin"),
  },
]);

const group = computed(() => (props.pinned ? "pinned" : "scrolling"));
const { isDragging } = useSortable({
  id: () => props.column.key,
  index: () => props.groupIndex,
  group,
  type: group,
  accept: group,
  element: useTemplateRef("header"),
});

const isEnd = computed(() => props.column.align === "end");

const arrowClass = computed(() => {
  if (!props.direction) return "lucide-arrow-up-down";
  return props.direction === "asc" ? "lucide-arrow-up" : "lucide-arrow-down";
});

function sort() {
  if (!props.sortDisabled) emit("sort");
}
</script>

<template>
  <div
    ref="header"
    role="columnheader"
    :aria-sort="ariaSort"
    class="group flex min-w-0 items-center gap-1 text-ink-gray-5"
    :class="isDragging && 'opacity-50'"
  >
    <Tooltip
      v-if="column.sortField"
      :text="
        sortDisabled
          ? CURRENCY_SORT_TOOLTIP
          : `Order by ${column.label.toLowerCase()}`
      "
    >
      <!-- eslint-disable vue/no-restricted-v-bind -- stays hoverable so the tooltip says why -->
      <!-- frappe-ui's ListHeaderCellSort draws this, but is a columnheader of its own and
           can't be disabled. A right-aligned heading leads with the arrow, so its label
           lines up with the values below. -->
      <button
        type="button"
        class="group/sort inline-flex h-7 min-w-0 items-center gap-1 rounded-4 text-sm-medium leading-tighter select-none"
        :class="[
          sortDisabled && 'cursor-not-allowed text-ink-gray-4',
          isEnd && 'order-last',
        ]"
        :aria-disabled="sortDisabled || undefined"
        @click="sort"
      >
        <span v-if="!isEnd" class="truncate">{{ column.label }}</span>
        <span
          class="block size-3.5 shrink-0"
          :class="[
            arrowClass,
            !direction && 'opacity-0 group-hover/sort:opacity-100',
            sortDisabled && 'hidden',
          ]"
          aria-hidden="true"
        />
        <span v-if="isEnd" class="truncate">{{ column.label }}</span>
      </button>
      <!-- eslint-enable vue/no-restricted-v-bind -->
    </Tooltip>
    <span
      v-else
      class="flex h-7 min-w-0 items-center text-sm-medium leading-tighter"
      :class="isEnd && 'order-last'"
    >
      <span class="truncate">{{ column.label }}</span>
    </span>
    <InfoHoverCard v-if="help" :help="help" />
    <Dropdown :options="pinOptions" side="bottom">
      <button
        type="button"
        class="shrink-0 rounded-1 p-0.5 text-ink-gray-6 transition-opacity focus:outline-none focus-visible:opacity-100 focus-visible:ring focus-visible:ring-outline-gray-3 data-[state=open]:opacity-100 md:opacity-0 md:group-hover:opacity-100"
        :aria-label="`${column.label} column options`"
      >
        <span class="lucide-chevron-down block size-3.5" aria-hidden="true" />
      </button>
    </Dropdown>
  </div>
</template>
