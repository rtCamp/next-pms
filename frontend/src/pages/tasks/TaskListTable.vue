<script setup lang="ts">
import { computed } from "vue";
import { Button, dayjs, dialog, Dropdown, Spinner } from "frappe-ui";
import {
  flipSort,
  ListTable,
  type ListTableColumn,
  type ListTableSortOrder,
} from "@/components/ListTable";
import { LoadingOverlay } from "@/components/LoadingOverlay";
import { TaskStatus, type TaskStatusValue } from "@/components/TaskStatus";
import { useSession } from "@/session";
import { formatHours } from "@/utils/format";
import AddTimeCell from "./cells/AddTimeCell.vue";
import LikeCell from "./cells/LikeCell.vue";
import SubjectCell from "./cells/SubjectCell.vue";
import { MAX_PINNED_TASK_COLUMNS, TASK_PRIORITIES } from "./constants";
import type { TaskListItem, TaskPriority } from "./types";
import { useTaskColumns } from "./useTaskColumns";
import { useTaskFilters } from "./useTaskFilters";
import { useTaskList } from "./useTaskList";

const emit = defineEmits<{
  openTask: [name: string];
  editTask: [task: TaskListItem];
  addTime: [task: TaskListItem];
}>();

const taskList = useTaskList();
const session = useSession();
const layout = useTaskColumns();
const { filters, sort, setSort, resetFilters } = useTaskFilters();

const isFiltered = computed(
  () =>
    filters.value.search !== "" ||
    filters.value.project !== "" ||
    filters.value.status.length > 0 ||
    filters.value.advanced.length > 0,
);

// A new column starts descending and a second click flips it, as the app always has.
function onSortClick(column: ListTableColumn) {
  if (column.sortField) setSort(flipSort(sort.value, column.sortField));
}

function onSetSort(field: string, order: ListTableSortOrder | null) {
  setSort(order ? { field, order } : null);
}

function emptyAsNA(value: string | null | undefined) {
  return value ? value : "N/A";
}

function priorityLabel(priority: string) {
  return TASK_PRIORITIES.includes(priority as TaskPriority) ? priority : "N/A";
}

function formatDueDate(date: string | null) {
  return date ? dayjs(date).format("MMM D, YYYY") : null;
}

function canDelete(task: TaskListItem) {
  return session.can("project_admin") || task.owner === session.userId;
}

function confirmDelete(task: TaskListItem) {
  dialog.danger({
    title: "Delete task",
    message:
      "Are you sure you want to delete this task? This action cannot be undone.",
    onConfirm: () => taskList.deleteTask(task.name),
  });
}

function rowActions(task: TaskListItem) {
  const edit = {
    label: "Edit",
    icon: "lucide-pencil",
    onClick: () => emit("editTask", task),
  };
  if (!canDelete(task)) return [edit];
  return [
    edit,
    {
      label: "Delete",
      icon: "lucide-trash-2",
      theme: "red" as const,
      onClick: () => confirmDelete(task),
    },
  ];
}

const rowKey = (task: TaskListItem) => task.name;
</script>

<template>
  <div
    v-if="taskList.isInitialLoad"
    class="flex h-64 items-center justify-center"
  >
    <Spinner class="size-6" />
  </div>
  <LoadingOverlay v-else :active="taskList.isFilterRequest">
    <div class="flex min-h-0 flex-1 flex-col">
      <ListTable
        :columns="layout.columns.value"
        :pinned-count="layout.pinned.value.length"
        :max-pinned="MAX_PINNED_TASK_COLUMNS"
        :widths="layout.widths.value"
        :sort="sort"
        :rows="taskList.rows"
        :row-key="rowKey"
        label="Tasks"
        :can-load-more="taskList.canLoadMore"
        :loading-more="taskList.isNextPageLoading"
        @sort-click="onSortClick"
        @set-sort="onSetSort"
        @toggle-pin="layout.togglePin"
        @move="layout.move"
        @hide="layout.hide"
        @resize="layout.resize"
        @reorder="layout.reorder"
        @load-more="taskList.loadMore()"
      >
        <template #cell="{ row, column }">
          <SubjectCell
            v-if="column.key === 'subject'"
            :subject="row.subject"
            @open="emit('openTask', row.name)"
          />
          <span
            v-else-if="column.key === 'project_name'"
            class="block truncate text-base text-ink-gray-7"
          >
            {{ emptyAsNA(row.project_name) }}
          </span>
          <div
            v-else-if="column.key === 'status'"
            class="flex min-w-0 items-center gap-2 text-base text-ink-gray-7"
          >
            <TaskStatus :status="row.status as TaskStatusValue" />
            <span class="truncate">{{ row.status }}</span>
          </div>
          <span
            v-else-if="column.key === 'expected_time'"
            class="block truncate text-base text-ink-gray-7 tabular-nums"
          >
            {{ formatHours(row.expected_time) }}
          </span>
          <span
            v-else-if="column.key === 'priority'"
            class="block truncate text-base text-ink-gray-7"
          >
            {{ priorityLabel(row.priority) }}
          </span>
          <template v-else-if="column.key === 'exp_end_date'">
            <span
              v-if="formatDueDate(row.exp_end_date)"
              class="inline-flex min-w-0 items-center gap-1.5 text-base text-ink-gray-7"
            >
              <span
                class="lucide-calendar-clock size-4 shrink-0"
                aria-hidden="true"
              />
              <span class="truncate">{{
                formatDueDate(row.exp_end_date)
              }}</span>
            </span>
            <span v-else class="block text-base text-ink-gray-5">N/A</span>
          </template>
          <div
            v-else-if="column.key === 'actions'"
            class="flex items-center justify-end gap-3 pl-2"
          >
            <AddTimeCell @add-time="emit('addTime', row)" />
            <LikeCell
              :name="row.name"
              :liked-by="row._liked_by"
              @toggled="taskList.refresh()"
            />
            <Dropdown :options="rowActions(row)" align="end">
              <Button
                variant="ghost"
                size="sm"
                icon="lucide-ellipsis"
                aria-label="Task actions"
              />
            </Dropdown>
          </div>
        </template>
        <template v-if="!taskList.isFilterRequest" #empty>
          <div
            v-if="isFiltered"
            class="flex flex-col items-center gap-3 py-10 text-center"
          >
            <p class="text-base text-ink-gray-5">
              No tasks match these filters
            </p>
            <Button label="Clear filters" @click="resetFilters" />
          </div>
          <p v-else class="py-10 text-center text-base text-ink-gray-5">
            No tasks found.
          </p>
        </template>
      </ListTable>
    </div>
  </LoadingOverlay>
</template>
