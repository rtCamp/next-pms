<script setup lang="ts">
import { computed } from "vue";
import { Button, Tooltip } from "frappe-ui";
import { ListCell, ListRow } from "frappe-ui/list";
import { FilledStarIcon } from "@/icons";
import LevelLabels from "./LevelLabels.vue";
import TimeCell from "./TimeCell.vue";
import {
  ACTION_CELL_CLASS,
  DAY_CELL_CLASS,
  INDENT_CLASS,
  ROW_CLASS,
  totalHoursClass,
} from "./constants";
import type { TotalRowProps } from "./types";

const props = withDefaults(defineProps<TotalRowProps>(), {
  level: 1,
  starred: false,
  totalHours: "",
  disabled: false,
});

const emit = defineEmits<{
  /** The star button was pressed to import or clear liked tasks. */
  star: [];
  /** A day's add-time button was pressed; `date` is the cell's `date`. */
  cellClick: [dayIndex: number, date: string | undefined];
}>();

defineSlots<{
  /** Replaces the star button. */
  prefix?: () => unknown;
}>();

const starLabel = computed(() =>
  props.starred ? "Clear imported tasks" : "Import liked tasks to this week",
);
</script>

<template>
  <ListRow :class="ROW_CLASS">
    <ListCell :class="['min-w-0 gap-2', INDENT_CLASS[level]]">
      <slot name="prefix">
        <Tooltip :text="starLabel">
          <Button
            variant="ghost"
            size="sm"
            :aria-label="starLabel"
            @click="emit('star')"
          >
            <template #icon>
              <FilledStarIcon
                v-if="starred"
                class="size-4 text-ink-amber-5"
                aria-hidden="true"
              />
              <span
                v-else
                class="lucide-star size-4 text-ink-gray-7"
                aria-hidden="true"
              />
            </template>
          </Button>
        </Tooltip>
      </slot>
      <LevelLabels :levels="levels" variant="total" />
    </ListCell>

    <ListCell
      v-for="(entry, index) in totalTimeEntries"
      :key="index"
      :class="DAY_CELL_CLASS"
    >
      <TimeCell
        :time="entry.time"
        :disabled="disabled || entry.disabled"
        time-class="text-base-medium text-ink-gray-8"
        @click="emit('cellClick', index, entry.date)"
      />
    </ListCell>

    <ListCell :class="DAY_CELL_CLASS">
      <span :class="totalHoursClass({ theme: totalHoursTheme })">
        {{ totalHours }}
      </span>
    </ListCell>

    <ListCell :class="ACTION_CELL_CLASS" />
  </ListRow>
</template>
