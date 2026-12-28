<script setup lang="ts">
import { computed } from "vue";
import { Button, Combobox, MultiSelect, Select, TextInput } from "frappe-ui";
import { ColumnSelector } from "@/components/ColumnSelector";
import { Filter, FilterLinkValue } from "@/components/Filter";
import { InfoHoverCard } from "@/components/InfoHoverCard";
import { SortSelector } from "@/components/SortSelector";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { useProjectPhases } from "@/composables/useProjectPhases";
import { useSession } from "@/session";
import {
  BURN_COLUMN_KEYS,
  MAX_PINNED_COLUMNS,
  MONETARY_SORT_FIELDS,
  PIN_LIMIT_TOOLTIP,
  PROJECT_SORT_FIELDS,
  PROJECT_STATUS_OPTIONS,
  RAG_OPTIONS,
} from "./constants";
import { projectFilterFields } from "./filterFields";
import { CURRENCY_HELP, CURRENCY_SORT_TOOLTIP } from "./help";
import type { ProjectStatus, RagStatus } from "./types";
import {
  AVAILABLE_PROJECT_COLUMNS,
  AVAILABLE_PROJECT_COLUMNS_WITHOUT_BURN,
  useProjectColumns,
} from "./useProjectColumns";
import { useProjectFilters } from "./useProjectFilters";
import WidestOption from "./WidestOption.vue";

const props = defineProps<{
  /** The kanban has no columns or sort, so their controls are left out. */
  kanban?: boolean;
}>();

const {
  filters,
  sort,
  setSearch,
  setRagStatus,
  setPhase,
  setStatus,
  setCurrency,
  setAdvanced,
  setSort,
  resetFilters,
  clearFilters,
  isFiltered,
} = useProjectFilters();
const {
  selectedColumns,
  isDefault: isDefaultLayout,
  reset: resetColumns,
} = useProjectColumns();
const session = useSession();
const projectPhases = useProjectPhases();
// Boot data is fixed for the page's life, so the list is read once.
const filterFields = projectFilterFields();

const search = useDebouncedSearch(() => filters.value.search, setSearch);

// Empties the box first, so a search still waiting to commit isn't committed after the clear.
function clearAll() {
  search.value = "";
  clearFilters();
}

const ragStatus = computed({
  get: () => filters.value.ragStatus,
  set: (value: (string | number)[]) => setRagStatus(value as RagStatus[]),
});

const currencyOptions = computed(() =>
  session.currencies.map((currency) => ({ label: currency, value: currency })),
);
const currency = computed({
  get: () => filters.value.currency || null,
  set: (value: string | number | null | undefined) =>
    setCurrency(value ? String(value) : ""),
});

const phaseOptions = computed(() => [
  { label: "All phases", value: "" },
  ...projectPhases.phases.map(({ phase }) => ({ label: phase, value: phase })),
]);
// No phase shows the placeholder, which reads the same as the "All phases" option.
const phase = computed({
  get: () => filters.value.phase || null,
  set: (value: string | number | null) => setPhase(value ? String(value) : ""),
});

const currencySizerValues = computed(() => [
  null,
  ...currencyOptions.value.map(({ value }) => value),
]);
// The values the filters' invisible copies show, so each keeps its widest width.
// MultiSelect sizes itself for its placeholder and "N selected" already.
const ragSizerValues = [[], ...RAG_OPTIONS.map(({ value }) => [value])];
const phaseSizerValues = computed(() => [
  null,
  ...phaseOptions.value.map(({ value }) => value),
]);
const statusSizerValues = [
  null,
  ...PROJECT_STATUS_OPTIONS.map(({ value }) => value),
];

const status = computed({
  get: () => filters.value.status || null,
  set: (value: string | number | null) =>
    setStatus((value ? String(value) : "") as ProjectStatus | ""),
});

const advanced = computed({
  get: () => filters.value.advanced,
  set: setAdvanced,
});

const canViewBurn = computed(() => session.can("view_cost_and_invoice_burn"));
const sortFields = computed(() =>
  PROJECT_SORT_FIELDS.filter(
    (field) => canViewBurn.value || !BURN_COLUMN_KEYS.has(field.field),
  ).map((field) => {
    const disabled =
      !filters.value.currency && MONETARY_SORT_FIELDS.includes(field.field);
    return {
      ...field,
      disabled,
      tooltipText: disabled ? CURRENCY_SORT_TOOLTIP : undefined,
    };
  }),
);
const sortModel = computed({
  get: () => (sort.value.field ? sort.value : null),
  set: setSort,
});

// Search, RAG status, phase and status live outside the Filter panel but count
// towards its "Clear all".
const externalFilterCount = computed(
  () =>
    Number(filters.value.search !== "") +
    Number(filters.value.ragStatus.length > 0) +
    Number(filters.value.phase !== "") +
    Number(filters.value.status !== ""),
);
</script>

<template>
  <div
    class="flex flex-wrap items-center justify-between gap-2 px-3 pt-5 pb-4 sm:px-5"
  >
    <div class="flex flex-wrap items-center gap-2">
      <!-- eslint-disable better-tailwindcss/no-restricted-classes -- TextInput has no prop to size its input from its text -->
      <TextInput
        v-model="search"
        class="shrink-0 [&_[data-slot=control]]:[field-sizing:content]"
        size="sm"
        type="search"
        placeholder="Search projects"
        aria-label="Search projects"
      >
        <template #prefix>
          <span
            class="lucide-search size-4 shrink-0 text-ink-gray-5"
            aria-hidden="true"
          />
        </template>
      </TextInput>
      <!-- eslint-enable better-tailwindcss/no-restricted-classes -->
      <WidestOption :values="ragSizerValues">
        <MultiSelect
          v-model="ragStatus"
          class="w-full"
          :options="RAG_OPTIONS"
          placeholder="RAG Status"
          hide-search
          aria-label="RAG Status"
        />
        <template #sizer="{ value }">
          <MultiSelect
            :model-value="value"
            :options="RAG_OPTIONS"
            placeholder="RAG Status"
            hide-search
            aria-label="RAG Status"
          />
        </template>
      </WidestOption>
      <div class="flex shrink-0 items-center gap-1.5">
        <WidestOption :values="currencySizerValues">
          <!-- eslint-disable better-tailwindcss/no-restricted-classes -- Combobox has no prop to size its input from its text -->
          <Combobox
            v-model="currency"
            class="w-full [&_[data-slot=input]]:[field-sizing:content]"
            :options="currencyOptions"
            placeholder="Currency"
            aria-label="Currency"
          >
            <template v-if="currency" #suffix="{ clear }">
              <button
                type="button"
                class="inline-flex shrink-0 items-center justify-center rounded-1 text-ink-gray-6 outline-none hover:text-ink-gray-8 focus-visible:ring focus-visible:ring-outline-gray-3"
                aria-label="Clear currency"
                @pointerdown.stop
                @click.stop="clear()"
              >
                <span class="lucide-x size-4" aria-hidden="true" />
              </button>
            </template>
          </Combobox>
          <template #sizer="{ value }">
            <Combobox
              class="[&_[data-slot=input]]:[field-sizing:content]"
              :model-value="value"
              :options="currencyOptions"
              placeholder="Currency"
              aria-label="Currency"
            >
              <template v-if="value" #suffix>
                <span class="lucide-x size-4" />
              </template>
            </Combobox>
          </template>
          <!-- eslint-enable better-tailwindcss/no-restricted-classes -->
        </WidestOption>
        <InfoHoverCard :help="CURRENCY_HELP" />
      </div>
      <WidestOption :values="phaseSizerValues">
        <!-- eslint-disable-next-line vuejs-accessibility/form-control-has-label -- aria-label reaches frappe-ui's trigger -->
        <Select
          v-model="phase"
          class="w-full"
          :options="phaseOptions"
          placeholder="All phases"
          aria-label="Phases"
        />
        <template #sizer="{ value }">
          <!-- eslint-disable-next-line vuejs-accessibility/form-control-has-label -- aria-label reaches frappe-ui's trigger -->
          <Select
            :model-value="value"
            :options="phaseOptions"
            placeholder="All phases"
            aria-label="Phases"
          />
        </template>
      </WidestOption>
      <WidestOption :values="statusSizerValues">
        <!-- eslint-disable-next-line vuejs-accessibility/form-control-has-label -- aria-label reaches frappe-ui's trigger -->
        <Select
          v-model="status"
          class="w-full"
          :options="PROJECT_STATUS_OPTIONS"
          placeholder="All statuses"
          aria-label="Status"
        />
        <template #sizer="{ value }">
          <!-- eslint-disable-next-line vuejs-accessibility/form-control-has-label -- aria-label reaches frappe-ui's trigger -->
          <Select
            :model-value="value"
            :options="PROJECT_STATUS_OPTIONS"
            placeholder="All statuses"
            aria-label="Status"
          />
        </template>
      </WidestOption>
      <Button
        v-if="isFiltered"
        variant="ghost"
        label="Clear filters"
        @click="clearAll"
      />
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <slot name="actions" />
      <ColumnSelector
        v-if="!props.kanban"
        v-model="selectedColumns"
        :available-columns="
          canViewBurn
            ? AVAILABLE_PROJECT_COLUMNS
            : AVAILABLE_PROJECT_COLUMNS_WITHOUT_BURN
        "
        pinnable
        :max-pinned="MAX_PINNED_COLUMNS"
        :labels="{ pinLimit: PIN_LIMIT_TOOLTIP }"
        :resettable="!isDefaultLayout"
        @reset="resetColumns"
      />
      <SortSelector
        v-if="!props.kanban"
        v-model="sortModel"
        :fields="sortFields"
      />
      <Filter
        v-model="advanced"
        :fields="filterFields"
        align="end"
        :external-filter-count="externalFilterCount"
        @clear-all="resetFilters"
      >
        <template #link-value="slotProps">
          <FilterLinkValue v-bind="slotProps" />
        </template>
      </Filter>
    </div>
  </div>
</template>
