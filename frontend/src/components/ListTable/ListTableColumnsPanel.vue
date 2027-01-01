<script setup lang="ts">
import { computed } from "vue";
import { isSortable } from "@dnd-kit/dom/sortable";
import { Accessibility } from "@dnd-kit/dom";
import {
  DragDropProvider,
  type DragDropProviderProps,
  type DragEndEvent,
} from "@dnd-kit/vue";
import ListTableColumnsPanelRow from "./ListTableColumnsPanelRow.vue";
import type { ListTableColumnOption } from "./types";

const props = defineProps<{
  /** Shown columns in display order, then the hidden ones. */
  columns: ListTableColumnOption[];
  resettable: boolean;
}>();

const emit = defineEmits<{
  toggle: [key: string];
  reorder: [key: string, target: string];
  reset: [];
}>();

// The handles are pointer-only (see the row), so dnd-kit mustn't make them tabbable.
const DRAG_PLUGINS: DragDropProviderProps["plugins"] = (defaults) =>
  defaults.filter((plugin) => plugin !== Accessibility);

const groups = computed(() => ({
  pinned: props.columns.filter((c) => c.shown && c.pinned).map((c) => c.key),
  scrolling: props.columns
    .filter((c) => c.shown && !c.pinned)
    .map((c) => c.key),
}));

function groupOf(column: ListTableColumnOption) {
  return column.pinned ? "pinned" : "scrolling";
}

function onDragEnd(event: DragEndEvent) {
  const source = event.operation.source;
  if (event.canceled || !source || !isSortable(source)) return;
  if (source.initialIndex === source.index) return;
  const group = source.group === "pinned" ? "pinned" : "scrolling";
  const target = groups.value[group][source.index];
  if (target) emit("reorder", String(source.id), target);
}
</script>

<template>
  <div role="menu" aria-label="Columns" class="flex flex-col p-1">
    <DragDropProvider :plugins="DRAG_PLUGINS" @drag-end="onDragEnd">
      <ListTableColumnsPanelRow
        v-for="column in columns"
        :key="column.key"
        :column="column"
        :group="groupOf(column)"
        :index="groups[groupOf(column)].indexOf(column.key)"
        @toggle="emit('toggle', column.key)"
      />
    </DragDropProvider>
    <template v-if="resettable">
      <div aria-hidden="true" class="my-1 border-t border-outline-gray-1" />
      <button
        type="button"
        role="menuitem"
        class="flex h-7 w-full items-center gap-2 rounded-4 px-2 text-left text-base text-ink-gray-8 hover:bg-surface-gray-2 focus-visible:bg-surface-gray-2 focus-visible:outline-none"
        @click="emit('reset')"
      >
        <span
          class="lucide-rotate-ccw size-4 text-ink-gray-6"
          aria-hidden="true"
        />
        Reset columns
      </button>
    </template>
  </div>
</template>
