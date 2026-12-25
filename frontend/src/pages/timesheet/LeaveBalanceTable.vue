<script setup lang="ts">
import {
  List,
  ListCell,
  ListHeader,
  ListHeaderCell,
  ListRow,
} from "frappe-ui/list";
import type { LeaveBalanceRow } from "./leaveBalance";

defineProps<{ rows: LeaveBalanceRow[] }>();

const COLUMNS = ["minmax(0,1fr)", "auto", "auto", "auto", "auto"];

const NUMBER_COLUMNS = [
  { key: "allocated", label: "Allocated", class: "px-1.5 text-ink-gray-6" },
  { key: "used", label: "Used", class: "px-1.5 text-ink-gray-6" },
  {
    key: "pendingApproval",
    label: "Pending approval",
    class: "px-1.5 text-ink-gray-6",
  },
  {
    key: "available",
    label: "Available",
    class: "pl-1.5 pr-2.5 font-semibold text-ink-gray-9",
  },
] as const;

const HEADER_CELL_CLASS = "text-p-xs font-medium text-ink-gray-5";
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
      <ListHeader class="bg-surface-gray-1">
        <ListHeaderCell :class="[HEADER_CELL_CLASS, 'pl-2.5 pr-1.5']">
          Leave type
        </ListHeaderCell>
        <ListHeaderCell
          v-for="column in NUMBER_COLUMNS"
          :key="column.key"
          :class="[
            HEADER_CELL_CLASS,
            'justify-end whitespace-nowrap',
            column.key === 'available' ? 'pl-1.5 pr-2.5' : 'px-1.5',
          ]"
        >
          {{ column.label }}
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
        <!-- Each row is its own grid: the hidden header label gives every row the header's column widths. -->
        <ListCell
          v-for="column in NUMBER_COLUMNS"
          :key="column.key"
          :class="['justify-end py-1.5 tabular-nums', column.class]"
        >
          <span class="grid justify-items-end">
            <span
              aria-hidden="true"
              :class="[
                HEADER_CELL_CLASS,
                'invisible col-start-1 row-start-1 h-0 whitespace-nowrap',
              ]"
            >
              {{ column.label }}
            </span>
            <span class="col-start-1 row-start-1">{{ row[column.key] }}</span>
          </span>
        </ListCell>
      </ListRow>
    </List>
  </div>
</template>
