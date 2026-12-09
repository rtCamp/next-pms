<script setup lang="ts">
import { computed } from "vue";
import { Combobox, MultiSelect, Select, TextInput } from "frappe-ui";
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
  ...projectPhases.phases.map(({ phase }) => ({ label: phase, value: phase })),
  { label: "All", value: "" },
]);
// No phase shows the placeholder rather than "All", as the React select did.
const phase = computed({
  get: () => filters.value.phase || null,
  set: (value: string | number | null) => setPhase(value ? String(value) : ""),
});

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
// towards its "Clear all", as in the React page.
const externalFilterCount = computed(
  () =>
    Number(filters.value.search !== "") +
    Number(filters.value.ragStatus.length > 0) +
    Number(filters.value.phase !== "") +
    Number(filters.value.status !== ""),
);
</script>

<template>
  <div class="flex flex-wrap justify-between gap-2 px-5 py-3.5">
    <div class="flex flex-wrap gap-2">
      <TextInput
        v-model="search"
        class="w-44 shrink-0"
        size="sm"
        placeholder="Search project"
        aria-label="Search project"
      />
      <MultiSelect
        v-model="ragStatus"
        class="w-44 shrink-0"
        :options="RAG_OPTIONS"
        placeholder="RAG Status"
        aria-label="RAG Status"
      />
      <div class="flex shrink-0 items-center gap-1.5">
        <Combobox
          v-model="currency"
          class="w-28"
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
        <InfoHoverCard :help="CURRENCY_HELP" />
      </div>
      <!-- eslint-disable-next-line vuejs-accessibility/form-control-has-label -- aria-label reaches frappe-ui's trigger -->
      <Select
        v-model="phase"
        :options="phaseOptions"
        placeholder="Phases"
        aria-label="Phases"
      />
      <!-- eslint-disable-next-line vuejs-accessibility/form-control-has-label -- aria-label reaches frappe-ui's trigger -->
      <Select
        v-model="status"
        :options="PROJECT_STATUS_OPTIONS"
        placeholder="Status"
        aria-label="Status"
      />
    </div>
    <div class="flex flex-wrap gap-2">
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
