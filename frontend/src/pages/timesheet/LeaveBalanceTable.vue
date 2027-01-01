<script setup lang="ts">
import type { LeaveBalanceRow } from "./leaveBalance";

defineProps<{ rows: LeaveBalanceRow[] }>();

const NUMBER_COLUMNS = [
  { key: "allocated", label: "Allocated" },
  { key: "used", label: "Used" },
  { key: "pendingApproval", label: "Pending approval" },
] as const;
</script>

<template>
  <div class="space-y-1.5">
    <span
      id="leave-balance-label"
      class="block text-sm leading-tighter text-ink-gray-6"
    >
      Leave balance
    </span>
    <div class="overflow-x-auto rounded-4 border border-outline-gray-2">
      <table
        class="w-full border-collapse text-p-sm tabular-nums"
        aria-labelledby="leave-balance-label"
      >
        <thead
          class="border-b border-outline-gray-2 bg-surface-gray-1 text-p-xs text-ink-gray-5"
        >
          <tr>
            <th scope="col" class="px-1.5 py-2 sm:px-2.5 text-left font-medium">
              Leave type
            </th>
            <th
              v-for="column in NUMBER_COLUMNS"
              :key="column.key"
              scope="col"
              class="px-1.5 py-2 sm:px-2.5 text-right font-medium"
            >
              {{ column.label }}
            </th>
            <th
              scope="col"
              class="px-1.5 py-2 sm:px-2.5 text-right font-medium"
            >
              Available
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-outline-gray-1">
          <tr v-for="row in rows" :key="row.leaveType">
            <th
              scope="row"
              class="px-1.5 py-2 sm:px-2.5 text-left font-normal text-ink-gray-8"
            >
              {{ row.leaveType }}
            </th>
            <td
              v-for="column in NUMBER_COLUMNS"
              :key="column.key"
              class="px-1.5 py-2 sm:px-2.5 text-right text-ink-gray-6"
            >
              {{ row[column.key] }}
            </td>
            <td
              class="px-1.5 py-2 sm:px-2.5 text-right font-semibold text-ink-gray-9"
            >
              {{ row.available }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
