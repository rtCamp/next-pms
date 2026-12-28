<script setup lang="ts" generic="Row extends { name: string }">
import { ref } from "vue";
import {
  List,
  ListCell,
  ListGroup,
  ListHeader,
  ListHeaderCell,
  ListRow,
} from "frappe-ui/list";
import { InfoHoverCard } from "@/components/InfoHoverCard";
import type { GroupColumn, RecordGroup } from "./types";

defineProps<{
  groups: RecordGroup<Row>[];
  /** Shown in a group without rows. */
  emptyText: string;
  /** The accessible name of the button that opens a row. */
  rowLabel: (row: Row) => string;
}>();

const emit = defineEmits<{ open: [row: Row] }>();

defineSlots<{
  /** A cell's content; the default is the row's value for the column. */
  cell?: (props: { row: Row; column: GroupColumn }) => unknown;
  /** The row's ⋯ menu. */
  actions?: (props: { row: Row }) => unknown;
}>();

const closed = ref(new Set<string>());

function toggle(value: string) {
  const next = new Set(closed.value);
  if (!next.delete(value)) next.add(value);
  closed.value = next;
}

function columns(group: RecordGroup<Row>): string[] {
  return [...group.columns.map((column) => column.track), "2rem"];
}

function cellText(row: Row, column: GroupColumn): string {
  const value = (row as Record<string, unknown>)[column.key];
  return value === null || value === undefined || value === ""
    ? "—"
    : String(value);
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <List
      v-for="group in groups"
      :key="group.value"
      :columns="columns(group)"
      :aria-label="group.label"
      class="list-row-px-2"
    >
      <ListGroup>
        <template #label>
          <h3 class="flex w-full">
            <button
              type="button"
              :aria-expanded="!closed.has(group.value)"
              class="group flex items-center gap-2 rounded-4 text-lg-semibold leading-tighter text-ink-gray-8 outline-none focus-visible:ring-2 focus-visible:ring-outline-gray-3"
              @click="toggle(group.value)"
            >
              <span
                class="lucide-chevron-down size-4 shrink-0 -rotate-90 text-ink-gray-5 transition-transform group-aria-expanded:rotate-0 motion-reduce:transition-none"
                aria-hidden="true"
              />
              <span>{{ group.label }}</span>
              <span
                class="rounded-full bg-surface-gray-2 px-1.5 py-0.5 text-xs text-ink-gray-6"
              >
                {{ group.rows.length }}
              </span>
            </button>
          </h3>
        </template>
        <template v-if="!closed.has(group.value)">
          <ListHeader>
            <ListHeaderCell v-for="column in group.columns" :key="column.key">
              {{ column.label }}
              <template v-if="column.help" #suffix>
                <InfoHoverCard :help="column.help" />
              </template>
            </ListHeaderCell>
            <ListHeaderCell>
              <span class="sr-only">Actions</span>
            </ListHeaderCell>
          </ListHeader>
          <p
            v-if="!group.rows.length"
            class="py-6 text-center text-sm text-ink-gray-5"
          >
            {{ emptyText }}
          </p>
          <ListRow
            v-for="row in group.rows"
            :key="row.name"
            class="min-h-11 text-base text-ink-gray-6 hover:bg-surface-gray-1"
          >
            <button
              type="button"
              class="absolute inset-0 cursor-pointer rounded-1 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-outline-gray-3"
              :aria-label="rowLabel(row)"
              @click="emit('open', row)"
            />
            <ListCell
              v-for="column in group.columns"
              :key="column.key"
              class="min-w-0"
            >
              <slot name="cell" :row="row" :column="column">
                <span class="truncate">{{ cellText(row, column) }}</span>
              </slot>
            </ListCell>
            <ListCell class="relative justify-end">
              <slot name="actions" :row="row" />
            </ListCell>
          </ListRow>
        </template>
      </ListGroup>
    </List>
  </div>
</template>
