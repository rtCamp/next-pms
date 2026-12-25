<script setup lang="ts">
import { computed } from "vue";
import {
  List,
  ListCell,
  ListHeader,
  ListHeaderCell,
  ListRow,
} from "frappe-ui/list";
import type { LeaveBalanceRow } from "./leaveBalance";

const props = defineProps<{ rows: LeaveBalanceRow[] }>();

const COLUMNS = ["minmax(0,1fr)", "auto", "auto", "auto", "auto"];

const NUMBER_COLUMNS = [
  {
    key: "allocated",
    label: "Allocated",
    padding: "px-1.5",
    value: "text-ink-gray-6",
  },
  { key: "used", label: "Used", padding: "px-1.5", value: "text-ink-gray-6" },
  {
    key: "pendingApproval",
    label: "Pending approval",
    padding: "px-1.5",
    value: "text-ink-gray-6",
  },
  {
    key: "available",
    label: "Available",
    padding: "pl-1.5 pr-2.5",
    value: "font-semibold text-ink-gray-9",
  },
] as const;

type NumberKey = (typeof NUMBER_COLUMNS)[number]["key"];

const HEADER_CELL_CLASS = "text-p-xs font-medium text-ink-gray-5";
const SIZER_CLASS = "invisible col-start-1 row-start-1 h-0 whitespace-nowrap";

// Digits are tabular, so the longest value is the widest.
const widestValue = computed(() => {
  const widest = {} as Record<NumberKey, string>;
  for (const { key } of NUMBER_COLUMNS) {
    widest[key] = props.rows
      .map((row) => String(row[key]))
      .reduce((a, b) => (b.length > a.length ? b : a), "");
  }
  return widest;
});
</script>

<template>
  <div class="space-y-1.5">
    <span
      id="leave-balance-label"
      class="block text-sm leading-tighter text-ink-gray-6"
    >
      Leave balance
    </span>
    <List
      :columns="COLUMNS"
      divider="none"
      aria-labelledby="leave-balance-label"
      class="overflow-clip rounded-4 border border-outline-gray-2 text-p-sm"
    >
      <!-- Each row is its own grid, so every number cell holds its column's label and widest value, hidden: all rows then take the same widths. -->
      <ListHeader class="bg-surface-gray-1">
        <ListHeaderCell :class="[HEADER_CELL_CLASS, 'pl-2.5 pr-1.5']">
          Leave type
        </ListHeaderCell>
        <ListHeaderCell
          v-for="column in NUMBER_COLUMNS"
          :key="column.key"
          :class="['justify-end', column.padding]"
        >
          <span class="grid justify-items-end">
            <span
              aria-hidden="true"
              :class="[SIZER_CLASS, 'text-p-sm tabular-nums', column.value]"
            >
              {{ widestValue[column.key] }}
            </span>
            <span
              :class="[
                HEADER_CELL_CLASS,
                'col-start-1 row-start-1 whitespace-nowrap',
              ]"
            >
              {{ column.label }}
            </span>
          </span>
        </ListHeaderCell>
      </ListHeader>
      <ListRow
        v-for="(row, index) in rows"
        :key="row.leaveType"
        :class="index > 0 && 'border-t border-outline-gray-1'"
      >
        <ListCell
          class="whitespace-nowrap py-1.5 pl-2.5 pr-1.5 text-ink-gray-8"
        >
          {{ row.leaveType }}
        </ListCell>
        <ListCell
          v-for="column in NUMBER_COLUMNS"
          :key="column.key"
          :class="['justify-end py-1.5 tabular-nums', column.padding]"
        >
          <span class="grid justify-items-end">
            <span aria-hidden="true" :class="[SIZER_CLASS, HEADER_CELL_CLASS]">
              {{ column.label }}
            </span>
            <span aria-hidden="true" :class="[SIZER_CLASS, column.value]">
              {{ widestValue[column.key] }}
            </span>
            <span :class="['col-start-1 row-start-1', column.value]">
              {{ row[column.key] }}
            </span>
          </span>
        </ListCell>
      </ListRow>
    </List>
  </div>
</template>
