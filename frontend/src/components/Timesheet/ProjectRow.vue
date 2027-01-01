<script setup lang="ts">
import { ListCell, ListRow } from "frappe-ui/list";
import RowToggle from "./RowToggle.vue";
import { useRowClickToggle } from "./useRowClickToggle";
import TimeCell from "./TimeCell.vue";
import {
  ACTION_CELL_CLASS,
  DAY_CELL_CLASS,
  INDENT_CLASS,
  ROW_CLASS,
  totalHoursClass,
} from "./constants";
import type { ProjectRowProps } from "./types";

withDefaults(defineProps<ProjectRowProps>(), {
  level: 1,
  totalHours: "",
  highlightTimeEntries: false,
});

const collapsed = defineModel<boolean>("collapsed", { default: false });
useRowClickToggle("row", () => (collapsed.value = !collapsed.value));

const emit = defineEmits<{
  /** A day's add-time button was pressed; `date` is the cell's `date`. */
  cellClick: [dayIndex: number, date: string | undefined];
}>();

defineSlots<{
  /** Icon before the label; defaults to a folder. */
  prefix?: () => unknown;
}>();
</script>

<template>
  <ListRow ref="row" :class="[ROW_CLASS, 'cursor-pointer']">
    <ListCell :class="['min-w-0 gap-2 text-ink-gray-8', INDENT_CLASS[level]]">
      <RowToggle v-model:collapsed="collapsed" :label="`Toggle ${label}`" />
      <span class="flex shrink-0 items-center">
        <slot name="prefix">
          <span
            class="lucide-folder size-4 text-ink-gray-6"
            aria-hidden="true"
          />
        </slot>
      </span>
      <span class="min-w-0 truncate text-base-medium">{{ label }}</span>
    </ListCell>

    <ListCell
      v-for="(entry, index) in timeEntries"
      :key="index"
      :class="DAY_CELL_CLASS"
    >
      <TimeCell
        :time="entry.time"
        :disabled="entry.disabled"
        :time-class="
          highlightTimeEntries && entry.time !== ''
            ? 'text-base-medium text-ink-gray-8'
            : 'text-base text-ink-gray-6'
        "
        @click="emit('cellClick', index, entry.date)"
      />
    </ListCell>

    <ListCell :class="DAY_CELL_CLASS">
      <span
        :class="totalHoursClass({ theme: totalHoursTheme, weight: 'regular' })"
      >
        {{ totalHours }}
      </span>
    </ListCell>

    <ListCell :class="ACTION_CELL_CLASS" />
  </ListRow>
</template>
