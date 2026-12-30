<script setup lang="ts">
import { computed } from "vue";
import { Button, Spinner } from "frappe-ui";
import type { FilterCondition } from "@/components/Filter";
import {
  ListTable,
  cycleSort,
  type ListTableColumn,
} from "@/components/ListTable";
import { LoadingOverlay } from "@/components/LoadingOverlay";
import ProjectListCell from "./cells/ProjectListCell.vue";
import {
  DEFAULT_PROJECT_SORT,
  MAX_PINNED_COLUMNS,
  MONETARY_SORT_FIELDS,
} from "./constants";
import { CURRENCY_SORT_TOOLTIP } from "./help";
import type {
  ProjectListColumn,
  ProjectListItem,
  ProjectPerson,
} from "./types";
import { useProjectColumns } from "./useProjectColumns";
import { useProjectFilters } from "./useProjectFilters";
import { useProjectList } from "./useProjectList";

const projectList = useProjectList();
const layout = useProjectColumns();
const { filters, sort, setSort, setAdvanced, clearFilters, quickFilterCount } =
  useProjectFilters();

/** Amount sorts need one currency to compare in, so they wait for the Currency filter. */
const columns = computed<ProjectListColumn[]>(() =>
  layout.columns.value.map((column) =>
    !filters.value.currency &&
    MONETARY_SORT_FIELDS.includes(column.sortField ?? "")
      ? { ...column, sortDisabledReason: CURRENCY_SORT_TOOLTIP }
      : column,
  ),
);

const isFiltered = computed(
  () =>
    // A currency alone is the page's default, not a filter the user set.
    quickFilterCount.value - Number(filters.value.currency !== "") > 0 ||
    filters.value.advanced.length > 0,
);

/** The field each people column filters on. */
const PERSON_FIELDS: Record<string, string> = {
  project_manager: "custom_project_manager",
  engineering_manager: "custom_engineering_manager",
};

let personFilterCount = 0;

/** As CRM's list: a person replaces any filter already on that field. */
function filterByPerson(column: ProjectListColumn, person: ProjectPerson) {
  const field = PERSON_FIELDS[column.key];
  if (!field) return;
  const condition: FilterCondition = {
    id: `person-${++personFilterCount}-${Date.now()}`,
    field,
    operator: "=",
    value: person.user,
    displayLabel: person.full_name,
  };
  setAdvanced([
    ...filters.value.advanced.filter((existing) => existing.field !== field),
    condition,
  ]);
}

function onSortClick(column: ListTableColumn) {
  if (!column.sortField || column.sortDisabledReason) return;
  const next = cycleSort(sort.value, column.sortField, DEFAULT_PROJECT_SORT);
  // The default sort leaves the URL, as a fresh page has it.
  const isDefault =
    next.field === DEFAULT_PROJECT_SORT.field &&
    next.order === DEFAULT_PROJECT_SORT.order;
  setSort(isDefault ? null : next);
}

function onSetSort(field: string, order: "asc" | "desc" | null) {
  setSort(order ? { field, order } : null);
}

function columnOf(column: ListTableColumn) {
  return column as ProjectListColumn;
}

const rowKey = (project: ProjectListItem) => project.name;
const rowRoute = (project: ProjectListItem) => `/projects/${project.name}`;
</script>

<template>
  <div
    v-if="projectList.isInitialLoad"
    class="flex h-64 items-center justify-center"
  >
    <Spinner class="size-6" />
  </div>
  <LoadingOverlay v-else :active="projectList.isFilterRequest">
    <div class="flex min-h-0 flex-1 flex-col">
      <ListTable
        :columns="columns"
        :pinned-count="layout.pinned.value.length"
        :max-pinned="MAX_PINNED_COLUMNS"
        :widths="layout.widths.value"
        :sort="sort"
        :rows="projectList.rows as ProjectListItem[]"
        :row-key="rowKey"
        :row-route="rowRoute"
        label="Projects"
        :can-load-more="projectList.canLoadMore"
        :loading-more="projectList.isNextPageLoading"
        @sort-click="onSortClick"
        @set-sort="onSetSort"
        @toggle-pin="layout.togglePin"
        @move="layout.move"
        @hide="layout.hide"
        @resize="layout.resize"
        @reorder="layout.reorder"
        @load-more="projectList.loadMore()"
      >
        <template #cell="{ row, column }">
          <ProjectListCell
            :project="row"
            :column="columnOf(column)"
            @filter-by-person="filterByPerson(columnOf(column), $event)"
          />
        </template>
        <template v-if="!projectList.isFilterRequest" #empty>
          <div
            v-if="isFiltered"
            class="flex flex-col items-center gap-3 py-10 text-center"
          >
            <p class="text-base text-ink-gray-5">
              No projects match these filters
            </p>
            <Button label="Clear filters" @click="clearFilters" />
          </div>
          <p v-else class="py-10 text-center text-base text-ink-gray-5">
            No projects found.
          </p>
        </template>
      </ListTable>
    </div>
  </LoadingOverlay>
</template>
