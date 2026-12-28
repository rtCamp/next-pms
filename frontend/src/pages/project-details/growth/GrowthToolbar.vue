<script setup lang="ts">
import { computed } from "vue";
import { Button, Select } from "frappe-ui";
import { InfoHoverCard } from "@/components/InfoHoverCard";
import FitToOptions from "@/pages/project-details/shared/FitToOptions.vue";
import { SortSelector } from "@/components/SortSelector";
import { GROWTH_SORT_FIELDS } from "./constants";
import { nameFilterOptions } from "./growth";
import { GROWTH_HELP } from "./help";
import OwnerFilter from "./OwnerFilter.vue";
import { useGrowth } from "./useGrowth";

const {
  filters,
  sort,
  hasActiveFilters,
  clearFilters,
  activityOwnerOptions,
  ideationOwnerOptions,
  statuses,
  categories,
} = useGrowth();

const statusOptions = computed(() =>
  nameFilterOptions("All statuses", statuses.value),
);
const categoryOptions = computed(() =>
  nameFilterOptions("All categories", categories.value),
);
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex flex-wrap gap-2">
      <OwnerFilter
        v-model="filters.activityOwner"
        placeholder="Activity owner"
        :options="activityOwnerOptions"
      />
      <div class="flex items-center gap-1.5">
        <OwnerFilter
          v-model="filters.ideationOwner"
          placeholder="Ideation owner"
          :options="ideationOwnerOptions"
        />
        <InfoHoverCard :help="GROWTH_HELP.owners" />
      </div>
      <FitToOptions
        v-slot="{ sizer, value }"
        :values="[undefined, ...statusOptions.map((option) => option.value)]"
      >
        <Select
          :model-value="sizer ? value : filters.status"
          :class="['text-ink-gray-7', !sizer && 'w-full']"
          :options="statusOptions"
          placeholder="Status"
          aria-label="Status"
          @update:model-value="filters.status = String($event ?? '')"
        />
      </FitToOptions>
      <FitToOptions
        v-slot="{ sizer, value }"
        :values="[undefined, ...categoryOptions.map((option) => option.value)]"
      >
        <Select
          :model-value="sizer ? value : filters.category"
          :class="['text-ink-gray-7', !sizer && 'w-full']"
          :options="categoryOptions"
          placeholder="Category"
          aria-label="Category"
          @update:model-value="filters.category = String($event ?? '')"
        />
      </FitToOptions>
      <Button
        v-if="hasActiveFilters"
        variant="ghost"
        label="Clear"
        @click="clearFilters()"
      />
    </div>
    <SortSelector
      v-model="sort"
      class="text-base text-ink-gray-7"
      :fields="GROWTH_SORT_FIELDS"
    />
  </div>
</template>
