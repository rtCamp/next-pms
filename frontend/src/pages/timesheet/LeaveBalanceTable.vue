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

const COLUMNS = ["minmax(0,1fr)", "4.25rem", "2.75rem", "7.25rem", "4.5rem"];

const NUMBER_COLUMNS = [
  { key: "allocated", label: "Allocated" },
  { key: "used", label: "Used" },
  { key: "pendingApproval", label: "Pending approval" },
] as const;

const HEADER_CELL_CLASS = "text-p-xs font-medium text-ink-gray-5";
const NUMBER_CELL_CLASS = "justify-end py-1.5 tabular-nums";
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
          :class="[HEADER_CELL_CLASS, 'justify-end whitespace-nowrap px-1.5']"
        >
          {{ column.label }}
        </ListHeaderCell>
        <ListHeaderCell
          :class="[
            HEADER_CELL_CLASS,
            'justify-end whitespace-nowrap pl-1.5 pr-2.5',
          ]"
        >
          Available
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
          :class="[NUMBER_CELL_CLASS, 'px-1.5 text-ink-gray-6']"
        >
          {{ row[column.key] }}
        </ListCell>
        <ListCell
          :class="[
            NUMBER_CELL_CLASS,
            'pl-1.5 pr-2.5 font-semibold text-ink-gray-9',
          ]"
        >
          {{ row.available }}
        </ListCell>
      </ListRow>
    </List>
  </div>
</template>
