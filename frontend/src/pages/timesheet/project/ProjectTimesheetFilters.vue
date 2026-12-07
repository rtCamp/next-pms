<script setup lang="ts">
import { computed } from "vue";
import { TextInput } from "frappe-ui";
import { Filter, FilterLinkValue } from "@/components/Filter";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { PROJECT_TIMESHEET_FILTER_FIELDS } from "@/pages/timesheet/constants";
import { useProjectTimesheet } from "./useProjectTimesheet";

const timesheet = useProjectTimesheet();

const search = useDebouncedSearch(
  () => timesheet.filters.search,
  timesheet.setSearch,
);

const compositeFilters = computed({
  get: () => timesheet.filters.compositeFilters,
  set: timesheet.setCompositeFilters,
});
</script>

<template>
  <div class="mb-3.5 flex flex-wrap justify-between gap-2">
    <TextInput
      v-model="search"
      class="w-68 shrink-0"
      placeholder="Search project"
      aria-label="Search project"
    />
    <Filter
      v-model="compositeFilters"
      :fields="PROJECT_TIMESHEET_FILTER_FIELDS"
      align="end"
      :external-filter-count="timesheet.filters.search !== '' ? 1 : 0"
      @clear-all="timesheet.resetFilters()"
    >
      <template #link-value="slotProps">
        <FilterLinkValue v-bind="slotProps" />
      </template>
    </Filter>
  </div>
</template>
