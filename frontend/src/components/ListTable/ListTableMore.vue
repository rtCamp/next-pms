<script setup lang="ts">
import { ref, watch } from "vue";
import { Button, Popover } from "frappe-ui";
import ListTableColumnsPanel from "./ListTableColumnsPanel.vue";
import ListTableSortPanel from "./ListTableSortPanel.vue";
import type {
  ListTableColumnOption,
  ListTableSort,
  ListTableSortField,
} from "./types";

defineProps<{
  columns: ListTableColumnOption[];
  /** The layout differs from the default, so Columns offers Reset columns. */
  columnsResettable: boolean;
  sortFields: ListTableSortField[];
  sort: ListTableSort | null;
  defaultSort?: ListTableSort | null;
}>();

const emit = defineEmits<{
  toggleColumn: [key: string];
  reorderColumn: [key: string, target: string];
  resetColumns: [];
  "update:sort": [sort: ListTableSort | null];
}>();

const open = ref(false);
const panel = ref<"columns" | "sort" | null>(null);

watch(open, (isOpen) => {
  if (!isOpen) panel.value = null;
});

const ITEMS = [
  { key: "columns", label: "Columns", icon: "lucide-columns-3" },
  { key: "sort", label: "Sort", icon: "lucide-arrow-up-down" },
] as const;

function setPanel(key: "columns" | "sort", isOpen: boolean) {
  if (isOpen) panel.value = key;
  else if (panel.value === key) panel.value = null;
}
</script>

<template>
  <Popover v-model:open="open" align="end">
    <template #trigger>
      <Button
        variant="subtle"
        icon="lucide-ellipsis"
        label="More"
        aria-haspopup="menu"
      />
    </template>
    <div role="menu" aria-label="More" class="flex w-48 flex-col p-1">
      <Popover
        v-for="item in ITEMS"
        :key="item.key"
        :open="panel === item.key"
        side="left"
        align="start"
        :offset="8"
        @update:open="(isOpen: boolean) => setPanel(item.key, isOpen)"
      >
        <template #trigger>
          <button
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            :aria-expanded="panel === item.key"
            class="flex h-7 w-full items-center gap-2 rounded-4 px-2 text-left text-base text-ink-gray-8 hover:bg-surface-gray-2 focus-visible:bg-surface-gray-2 focus-visible:outline-none"
            :class="panel === item.key && 'bg-surface-gray-2'"
          >
            <span
              class="size-4 text-ink-gray-6"
              :class="item.icon"
              aria-hidden="true"
            />
            <span class="flex-1">{{ item.label }}</span>
            <span
              class="lucide-chevron-right size-3.5 text-ink-gray-5"
              aria-hidden="true"
            />
          </button>
        </template>
        <div class="max-h-[calc(100vh-7.5rem)] overflow-auto">
          <ListTableColumnsPanel
            v-if="item.key === 'columns'"
            :columns="columns"
            :resettable="columnsResettable"
            @toggle="(key) => emit('toggleColumn', key)"
            @reorder="(key, target) => emit('reorderColumn', key, target)"
            @reset="emit('resetColumns')"
          />
          <ListTableSortPanel
            v-else
            :fields="sortFields"
            :sort="sort"
            :default-sort="defaultSort"
            @update:sort="(next) => emit('update:sort', next)"
          />
        </div>
      </Popover>
    </div>
  </Popover>
</template>
