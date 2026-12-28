<script setup lang="ts">
import { dayjs, Tooltip } from "frappe-ui";
import {
  List,
  ListCell,
  ListHeader,
  ListHeaderCell,
  ListRow,
  ListRows,
} from "frappe-ui/list";
import TruncatedText from "@/pages/project-details/TruncatedText.vue";
import { APPROXIMATE_DATE_TOOLTIP } from "./help";
import type { RagColumn, RagHistory, RagTrigger } from "./types";

defineProps<{
  label: string;
  columns: RagColumn[];
  rows: (RagTrigger | RagHistory)[];
  rowKey: (row: RagTrigger | RagHistory) => string;
  emptyMessage: string;
}>();

function formatDate(date: string | null | undefined) {
  return date ? dayjs(date).format("MMM D, YYYY") : "—";
}
</script>

<template>
  <div class="overflow-x-auto">
    <List
      :columns="columns.map((column) => column.width)"
      :row-height="40"
      :aria-label="label"
      class="w-full min-w-min list-gap-4 list-row-px-2"
    >
      <!-- eslint-disable better-tailwindcss/no-restricted-classes -- 24px header; frappe-ui's ListHeader is 32px and takes no size prop -->
      <ListHeader class="data-[slot=list-header]:h-6">
        <!-- eslint-enable better-tailwindcss/no-restricted-classes -->
        <ListHeaderCell v-for="column in columns" :key="column.key">
          {{ column.label }}
        </ListHeaderCell>
      </ListHeader>
      <p v-if="!rows.length" class="p-2 text-base text-ink-gray-5">
        {{ emptyMessage }}
      </p>
      <ListRows v-else v-slot="{ item }" :items="rows" :row-key="rowKey">
        <ListRow>
          <ListCell
            v-for="column in columns"
            :key="column.key"
            class="min-w-0 text-base text-ink-gray-6"
          >
            <TruncatedText
              v-if="column.key === 'type'"
              :text="item.type_label"
            />
            <span
              v-else-if="column.key === 'trigger_date'"
              class="tabular-nums"
            >
              <Tooltip
                v-if="
                  item.trigger_date && item.date_precision === 'Approximate'
                "
                :text="APPROXIMATE_DATE_TOOLTIP"
              >
                <span>~{{ formatDate(item.trigger_date) }}</span>
              </Tooltip>
              <template v-else>{{ formatDate(item.trigger_date) }}</template>
            </span>
            <span v-else-if="column.key === 'clear_date'" class="tabular-nums">
              {{ formatDate((item as RagHistory).clear_date) }}
            </span>
            <span v-else class="truncate">{{ item.alert }}</span>
          </ListCell>
        </ListRow>
      </ListRows>
    </List>
  </div>
</template>
