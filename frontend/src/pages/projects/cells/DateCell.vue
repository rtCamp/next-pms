<script setup lang="ts">
import { computed } from "vue";
import { dayjs } from "frappe-ui";
import { formatFullDate } from "../format";

const props = defineProps<{
  date: string | null;
  /** Marks a date before today as overdue, as the next milestone does. */
  dueDate?: boolean;
}>();

const overdue = computed(
  () =>
    props.dueDate &&
    Boolean(props.date) &&
    (props.date as string) < dayjs().format("YYYY-MM-DD"),
);
</script>

<template>
  <span
    v-if="date && overdue"
    class="inline-flex min-w-0 items-center gap-1.5 text-base text-ink-red-6"
  >
    <span class="lucide-triangle-alert size-4 shrink-0" aria-hidden="true" />
    <span class="truncate">{{ formatFullDate(date) }}</span>
    <span class="sr-only">(overdue)</span>
  </span>
  <span v-else class="block truncate text-base text-ink-gray-7">
    {{ date ? formatFullDate(date) : "—" }}
  </span>
</template>
