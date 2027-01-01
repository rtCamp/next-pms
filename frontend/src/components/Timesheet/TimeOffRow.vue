<script setup lang="ts">
import { Tooltip } from "frappe-ui";
import { ListCell, ListRow } from "frappe-ui/list";
import { InfoHoverCard } from "@/components/InfoHoverCard";
import {
  ACTION_CELL_CLASS,
  DAY_CELL_CLASS,
  INDENT_CLASS,
  ROW_CLASS,
} from "./constants";
import type { TimeOffRowProps } from "./types";

withDefaults(defineProps<TimeOffRowProps>(), {
  level: 1,
  label: "Time off",
  totalHours: "",
});

defineSlots<{
  /** Icon before the label; defaults to a crossed-out calendar. */
  prefix?: () => unknown;
}>();
</script>

<template>
  <ListRow :class="ROW_CLASS">
    <ListCell :class="['min-w-0 gap-2 text-ink-gray-8', INDENT_CLASS[level]]">
      <span class="flex shrink-0 items-center">
        <slot name="prefix">
          <span
            class="lucide-calendar-x-2 size-4 text-ink-gray-6"
            aria-hidden="true"
          />
        </slot>
      </span>
      <span class="min-w-0 truncate text-base-medium">{{ label }}</span>
      <InfoHoverCard v-if="help" :help="help" />
    </ListCell>

    <ListCell
      v-for="(entry, index) in timeOffEntries"
      :key="index"
      :class="DAY_CELL_CLASS"
    >
      <Tooltip
        :text="entry.holidayDescription ?? ''"
        :disabled="!entry.holidayDescription"
      >
        <div
          class="text-base lining-nums tabular-nums"
          :class="
            entry.time === '' || entry.holiday
              ? 'text-ink-gray-4'
              : 'text-ink-gray-6'
          "
        >
          <span>{{ entry.time === "" ? "-" : entry.time }}</span>
          <span v-if="entry.holidayDescription" class="sr-only">
            {{ entry.holidayDescription }}
          </span>
        </div>
      </Tooltip>
    </ListCell>

    <ListCell
      :class="[
        DAY_CELL_CLASS,
        'text-base text-ink-amber-7 lining-nums tabular-nums',
      ]"
    >
      {{ totalHours }}
    </ListCell>

    <ListCell :class="ACTION_CELL_CLASS" />
  </ListRow>
</template>
