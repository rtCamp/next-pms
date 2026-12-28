<script setup lang="ts">
import { Combobox, Select } from "frappe-ui";
import { Filter, FilterLinkValue, type FilterField } from "@/components/Filter";
import { InfoHoverCard } from "@/components/InfoHoverCard";
import FitToOptions from "@/pages/project-details/shared/FitToOptions.vue";
import { SortSelector } from "@/components/SortSelector";
import {
  EMPLOYEE_LIST_METHOD,
  RISK_LEVELS,
  RISK_SORT_FIELDS,
  RISK_STATUSES,
} from "./constants";
import { RISKS_HELP } from "./help";
import { useRisks } from "./useRisks";

const {
  quick,
  advanced,
  sort,
  activeQuickFilters,
  clearQuickFilters,
  riskOwnerOptions,
  ownerOptions,
} = useRisks();

const EQUALITY_OPERATORS = [
  { label: "Equals", value: "=" },
  { label: "Not equals", value: "!=" },
];

function userField(name: string, label: string): FilterField {
  return {
    name,
    label,
    type: "link",
    link: {
      doctype: "Employee",
      labelField: "employee_name",
      valueField: "user_id",
      customMethod: { method: EMPLOYEE_LIST_METHOD },
    },
    operators: EQUALITY_OPERATORS,
  };
}

const FILTER_FIELDS: FilterField[] = [
  { name: "risk_category", label: "Risk category", type: "string" },
  { name: "summary", label: "Summary", type: "string" },
  userField("risk_owner", "Risk owner"),
  userField("owner", "Owner"),
];

const STATUS_OPTIONS = [
  { label: "All", value: "" },
  ...RISK_STATUSES.map((status) => ({ label: status, value: status })),
];
const LEVEL_OPTIONS = [
  { label: "All", value: "" },
  ...RISK_LEVELS.map((level) => ({ label: level, value: level })),
];
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex flex-wrap gap-2">
      <!-- eslint-disable better-tailwindcss/no-restricted-classes -- the input sizes to its text, so each copy is as wide as its option -->
      <FitToOptions
        v-slot="{ sizer, value }"
        :values="[undefined, ...riskOwnerOptions.map((option) => option.value)]"
      >
        <Combobox
          :model-value="(sizer ? value : quick.riskOwner) || null"
          :class="[
            'text-ink-gray-7',
            sizer ? '[&_[data-slot=input]]:[field-sizing:content]' : 'w-full',
          ]"
          :options="riskOwnerOptions"
          placeholder="Risk owner"
          aria-label="Risk owner"
          open-on-focus
          @update:model-value="quick.riskOwner = String($event ?? '')"
        />
      </FitToOptions>
      <div class="flex items-center gap-1.5">
        <FitToOptions
          v-slot="{ sizer, value }"
          :values="[undefined, ...ownerOptions.map((option) => option.value)]"
        >
          <Combobox
            :model-value="(sizer ? value : quick.owner) || null"
            :class="[
              'text-ink-gray-7',
              sizer ? '[&_[data-slot=input]]:[field-sizing:content]' : 'w-full',
            ]"
            :options="ownerOptions"
            placeholder="Owner"
            aria-label="Owner"
            open-on-focus
            @update:model-value="quick.owner = String($event ?? '')"
          />
        </FitToOptions>
        <InfoHoverCard :help="RISKS_HELP.owners" />
      </div>
      <!-- eslint-enable better-tailwindcss/no-restricted-classes -->
      <!-- Select shows "All" for the "" option; unset, it shows the name. -->
      <FitToOptions
        v-slot="{ sizer, value }"
        :values="[undefined, ...STATUS_OPTIONS.map((option) => option.value)]"
      >
        <Select
          :model-value="(sizer ? value : quick.status) || undefined"
          :class="['text-ink-gray-7', !sizer && 'w-full']"
          :options="STATUS_OPTIONS"
          placeholder="Status"
          aria-label="Status"
          @update:model-value="quick.status = String($event ?? '')"
        />
      </FitToOptions>
      <FitToOptions
        v-slot="{ sizer, value }"
        :values="[undefined, ...LEVEL_OPTIONS.map((option) => option.value)]"
      >
        <Select
          :model-value="(sizer ? value : quick.riskLevel) || undefined"
          :class="['text-ink-gray-7', !sizer && 'w-full']"
          :options="LEVEL_OPTIONS"
          placeholder="Risk level"
          aria-label="Risk level"
          @update:model-value="quick.riskLevel = String($event ?? '')"
        />
      </FitToOptions>
    </div>
    <div class="flex gap-2">
      <Filter
        v-model="advanced"
        :fields="FILTER_FIELDS"
        align="end"
        :external-filter-count="activeQuickFilters"
        @clear-all="clearQuickFilters()"
      >
        <template #link-value="slotProps">
          <FilterLinkValue v-bind="slotProps" />
        </template>
      </Filter>
      <SortSelector
        v-model="sort"
        class="text-base text-ink-gray-7"
        :fields="RISK_SORT_FIELDS"
      />
    </div>
  </div>
</template>
