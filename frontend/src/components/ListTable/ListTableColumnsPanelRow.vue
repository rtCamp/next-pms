<script setup lang="ts">
import { useTemplateRef } from "vue";
import { useSortable } from "@dnd-kit/vue/sortable";
import type { ListTableColumnOption } from "./types";

const props = defineProps<{
  column: ListTableColumnOption;
  group: "pinned" | "scrolling";
  /** Position within its group; only shown columns reorder. */
  index: number;
}>();

const emit = defineEmits<{ toggle: [] }>();

const row = useTemplateRef("row");
const { isDragging } = useSortable({
  id: () => props.column.key,
  index: () => Math.max(props.index, 0),
  group: () => props.group,
  type: () => props.group,
  accept: () => props.group,
  disabled: () => !props.column.shown,
  element: () => (props.column.shown ? row.value : undefined),
  handle: useTemplateRef("handle"),
});

function toggle() {
  if (!props.column.required) emit("toggle");
}
</script>

<template>
  <div
    ref="row"
    class="flex items-center gap-1 rounded-4"
    :class="isDragging && 'bg-surface-elevation-2 shadow-lg'"
  >
    <!-- Pointer-only, as a menu holds only its items; the column header menu's
         Move left / Move right reorder from the keyboard. -->
    <button
      v-if="column.shown"
      ref="handle"
      type="button"
      tabindex="-1"
      aria-hidden="true"
      class="flex size-5 shrink-0 cursor-grab items-center justify-center rounded-4 text-ink-gray-4 focus-visible:ring-2 focus-visible:ring-outline-gray-3 focus-visible:outline-none active:cursor-grabbing"
      :title="`Drag to reorder ${column.label}`"
    >
      <span class="lucide-grip-vertical size-3.5" aria-hidden="true" />
    </button>
    <span v-else class="size-5 shrink-0" aria-hidden="true" />
    <!-- eslint-disable vue/no-restricted-v-bind -- a required column stays in the list, unchecked can't be picked -->
    <button
      type="button"
      role="menuitemcheckbox"
      :aria-checked="column.shown"
      :aria-disabled="column.required || undefined"
      class="flex h-7 min-w-0 flex-1 items-center gap-2 rounded-4 px-1.5 text-left text-base whitespace-nowrap hover:bg-surface-gray-2 focus-visible:bg-surface-gray-2 focus-visible:outline-none"
      :class="
        column.required
          ? 'cursor-default text-ink-gray-4 hover:bg-transparent'
          : 'text-ink-gray-8'
      "
      @click="toggle"
    >
      <!-- eslint-enable vue/no-restricted-v-bind -->
      <span
        v-if="column.pinned"
        class="lucide-pin size-3.5 shrink-0 text-ink-gray-5"
        aria-hidden="true"
      />
      <span class="flex-1 truncate">{{ column.label }}</span>
      <span
        v-if="column.shown"
        class="lucide-check size-3.5 shrink-0"
        aria-hidden="true"
      />
    </button>
  </div>
</template>
