<script setup lang="ts">
import { computed, ref } from "vue";
import { Combobox, MultiSelect } from "frappe-ui";
import { Filter, type FilterField } from "@/components/Filter";
import {
  ListTableMore,
  ListTableSearch,
  type ListTableSort,
} from "@/components/ListTable";
import { WidestOption } from "@/components/WidestOption";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { useDoctypeLinkLookup } from "@/composables/useDoctypeLinkLookup";
import {
  DEFAULT_TASK_SORT,
  TASK_PRIORITY_OPTIONS,
  TASK_SORT_FIELDS,
  TASK_STATUS_OPTIONS,
} from "./constants";
import type { TaskListStatus } from "./types";
import { useTaskColumns } from "./useTaskColumns";
import { useTaskFilters } from "./useTaskFilters";

const EQUALITY_OPERATORS = [
  { label: "Equals", value: "=" },
  { label: "Not Equals", value: "!=" },
];

const FILTER_FIELDS: FilterField[] = [
  {
    name: "priority",
    label: "Priority",
    type: "select",
    options: TASK_PRIORITY_OPTIONS,
    operators: EQUALITY_OPERATORS,
  },
  {
    name: "custom_is_billable",
    label: "Is Billable",
    type: "select",
    options: [
      { label: "Yes", value: "1" },
      { label: "No", value: "0" },
    ],
    operators: EQUALITY_OPERATORS,
  },
  { name: "exp_end_date", label: "Due date", type: "daterange" },
];

const SORT_FIELDS = [...TASK_SORT_FIELDS];

const {
  filters,
  sort,
  setSearch,
  setSearchOperator,
  setProject,
  setStatus,
  setAdvanced,
  setSort,
  resetFilters,
} = useTaskFilters();
const columns = useTaskColumns();

const search = useDebouncedSearch(() => filters.value.search, setSearch);
const searchOperator = computed({
  get: () => filters.value.searchOperator,
  set: setSearchOperator,
});

// Empties the box first, so a search still waiting to commit isn't committed after the clear.
function clearAll() {
  search.value = "";
  resetFilters();
}

const status = computed({
  get: () => filters.value.status,
  set: (value: (string | number)[]) => setStatus(value as TaskListStatus[]),
});
// MultiSelect sizes itself for its placeholder and "N selected" already; these are the single picks.
const statusSizerValues = [
  [],
  ...TASK_STATUS_OPTIONS.map(({ value }) => [value]),
];

const advanced = computed({
  get: () => filters.value.advanced,
  set: setAdvanced,
});

const sortModel = computed<ListTableSort | null>(() =>
  sort.value.field ? sort.value : null,
);

const selectedProjectLabel = computed(() =>
  filters.value.project
    ? filters.value.projectLabel || filters.value.project
    : "",
);
const projectQuery = ref("");
const projectLookup = useDoctypeLinkLookup({
  doctype: "Project",
  labelField: "project_name",
  // In input mode the combobox puts the selected option's label in the query; that's
  // not a search, so it's left out.
  query: () =>
    projectQuery.value === selectedProjectLabel.value ? "" : projectQuery.value,
  selected: () =>
    filters.value.project
      ? {
          label: filters.value.projectLabel || filters.value.project,
          value: filters.value.project,
        }
      : null,
});
const projectOptions = computed(() => [
  { label: "All", value: "" },
  ...projectLookup.options,
]);

// No project shows the placeholder rather than "All": in input mode the combobox keeps
// the selected label in the field, so typing would append to "All". Picking "All"
// clears the filter.
const project = computed({
  get: () => filters.value.project || null,
  set: (value: string | number | null) => {
    const next = value ? String(value) : "";
    const label = projectOptions.value.find(
      (option) => option.value === next,
    )?.label;
    setProject(next, label);
  },
});

// The box fits the placeholder or the picked project, whichever is wider.
const projectSizerValues = computed(() => [null, project.value]);

// Search, project and status live outside the Filter panel but count towards its
// "Clear all".
const externalFilterCount = computed(
  () =>
    Number(filters.value.search !== "") +
    Number(filters.value.project !== "") +
    Number(filters.value.status.length > 0),
);
</script>

<template>
  <div class="flex items-start justify-between gap-2 px-5 pt-3 pb-2">
    <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <ListTableSearch
        v-model="search"
        v-model:operator="searchOperator"
        label="Subject"
      />
      <WidestOption :values="projectSizerValues">
        <Combobox
          v-model="project"
          v-model:query="projectQuery"
          class="w-full"
          :options="projectOptions"
          :loading="projectLookup.loading"
          :filterable="false"
          placeholder="Project"
          aria-label="Project"
        />
        <template #sizer="{ value }">
          <Combobox
            :model-value="value"
            :options="projectOptions"
            placeholder="Project"
            aria-label="Project"
          />
        </template>
      </WidestOption>
      <WidestOption :values="statusSizerValues">
        <MultiSelect
          v-model="status"
          class="w-full"
          :options="TASK_STATUS_OPTIONS"
          placeholder="Status"
          aria-label="Status"
        />
        <template #sizer="{ value }">
          <MultiSelect
            :model-value="value"
            :options="TASK_STATUS_OPTIONS"
            placeholder="Status"
            aria-label="Status"
          />
        </template>
      </WidestOption>
    </div>
    <div class="flex shrink-0 items-center gap-2">
      <Filter
        v-model="advanced"
        :fields="FILTER_FIELDS"
        align="end"
        :external-filter-count="externalFilterCount"
        @clear-all="clearAll"
      />
      <ListTableMore
        :columns="columns.columnOptions.value"
        :columns-resettable="!columns.isDefault.value"
        :sort-fields="SORT_FIELDS"
        :sort="sortModel"
        :default-sort="DEFAULT_TASK_SORT"
        @toggle-column="columns.toggle"
        @reorder-column="columns.reorder"
        @reset-columns="columns.reset"
        @update:sort="setSort"
      />
    </div>
  </div>
</template>
