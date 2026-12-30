<script setup lang="ts">
import { computed } from "vue";
import { Combobox, MultiSelect, Select } from "frappe-ui";
import { Filter, FilterLinkValue } from "@/components/Filter";
import { InfoHoverCard } from "@/components/InfoHoverCard";
import {
  ListTableMore,
  ListTableSearch,
  type ListTableSort,
} from "@/components/ListTable";
import { WidestOption } from "@/components/WidestOption";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { useProjectPhases } from "@/composables/useProjectPhases";
import { useSession } from "@/session";
import RagDot from "./cells/RagDot.vue";
import {
  BURN_COLUMN_KEYS,
  DEFAULT_PROJECT_SORT,
  MONETARY_SORT_FIELDS,
  PROJECT_SORT_FIELDS,
  PROJECT_STATUS_OPTIONS,
  RAG_OPTIONS,
} from "./constants";
import { projectFilterFields } from "./filterFields";
import { CURRENCY_HELP, CURRENCY_SORT_TOOLTIP } from "./help";
import type { ProjectStatus, RagStatus } from "./types";
import { useProjectColumns } from "./useProjectColumns";
import { useProjectFilters } from "./useProjectFilters";

const props = defineProps<{
  /** The kanban has no columns or sort, so More is left out. */
  kanban?: boolean;
}>();

const {
  filters,
  sort,
  setSearch,
  setSearchOperator,
  setRagStatus,
  setPhase,
  setStatus,
  setCurrency,
  setAdvanced,
  setSort,
  clearFilters,
  quickFilterCount,
} = useProjectFilters();
const columns = useProjectColumns();
const session = useSession();
const projectPhases = useProjectPhases();
// Boot data is fixed for the page's life, so the list is read once.
const filterFields = projectFilterFields();

const search = useDebouncedSearch(() => filters.value.search, setSearch);
const searchOperator = computed({
  get: () => filters.value.searchOperator,
  set: setSearchOperator,
});

// Empties the box first, so a search still waiting to commit isn't committed after the clear.
function clearAll() {
  search.value = "";
  clearFilters();
}

const ragStatus = computed({
  get: () => filters.value.ragStatus,
  set: (value: (string | number)[]) => setRagStatus(value as RagStatus[]),
});
// MultiSelect sizes itself for its placeholder and "N selected" already; these are the single picks.
const ragSizerValues = [[], ...RAG_OPTIONS.map(({ value }) => [value])];

const currencyOptions = computed(() =>
  session.currencies.map((currency) => ({ label: currency, value: currency })),
);
const currency = computed({
  get: () => filters.value.currency || null,
  set: (value: string | number | null | undefined) =>
    setCurrency(value ? String(value) : ""),
});
const currencySizerValues = computed(() => [
  null,
  ...currencyOptions.value.map(({ value }) => value),
]);

const phaseOptions = computed(() => [
  { label: "All phases", value: "" },
  ...projectPhases.phases.map(({ phase }) => ({ label: phase, value: phase })),
]);
// No phase shows the placeholder, as CRM's quick filters do.
const phase = computed({
  get: () => filters.value.phase || null,
  set: (value: string | number | null) => setPhase(value ? String(value) : ""),
});
const phaseSizerValues = computed(() => [
  null,
  ...phaseOptions.value.map(({ value }) => value || null),
]);

const status = computed({
  get: () => filters.value.status || null,
  set: (value: string | number | null) =>
    setStatus((value ? String(value) : "") as ProjectStatus | ""),
});
const statusSizerValues = [
  null,
  ...PROJECT_STATUS_OPTIONS.map(({ value }) => value || null),
];

const advanced = computed({
  get: () => filters.value.advanced,
  set: setAdvanced,
});

const canViewBurn = computed(() => session.can("view_cost_and_invoice_burn"));
const sortFields = computed(() =>
  PROJECT_SORT_FIELDS.filter(
    (field) => canViewBurn.value || !BURN_COLUMN_KEYS.has(field.field),
  ).map((field) => ({
    ...field,
    disabledReason:
      !filters.value.currency && MONETARY_SORT_FIELDS.includes(field.field)
        ? CURRENCY_SORT_TOOLTIP
        : undefined,
  })),
);
const sortModel = computed<ListTableSort | null>(() =>
  sort.value.field ? (sort.value as ListTableSort) : null,
);
</script>

<template>
  <div class="flex items-start justify-between gap-2 px-5 pt-3 pb-2">
    <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <ListTableSearch
        v-model="search"
        v-model:operator="searchOperator"
        label="Project name"
      />
      <WidestOption :values="ragSizerValues">
        <MultiSelect
          v-model="ragStatus"
          class="w-full"
          :options="RAG_OPTIONS"
          placeholder="Health"
          aria-label="Health"
          hide-search
        >
          <template #item-prefix="{ item }">
            <RagDot :status="String(item.value)" decorative />
          </template>
        </MultiSelect>
        <template #sizer="{ value }">
          <MultiSelect
            :model-value="value"
            :options="RAG_OPTIONS"
            placeholder="Health"
            aria-label="Health"
            hide-search
          >
            <template #item-prefix="{ item }">
              <RagDot :status="String(item.value)" decorative />
            </template>
          </MultiSelect>
        </template>
      </WidestOption>
      <WidestOption :values="phaseSizerValues">
        <!-- eslint-disable-next-line vuejs-accessibility/form-control-has-label -- aria-label reaches frappe-ui's trigger -->
        <Select
          v-model="phase"
          class="w-full"
          :options="phaseOptions"
          placeholder="Phase"
          aria-label="Phase"
        />
        <template #sizer="{ value }">
          <!-- eslint-disable-next-line vuejs-accessibility/form-control-has-label -- aria-label reaches frappe-ui's trigger -->
          <Select
            :model-value="value"
            :options="phaseOptions"
            placeholder="Phase"
            aria-label="Phase"
          />
        </template>
      </WidestOption>
      <WidestOption :values="statusSizerValues">
        <!-- eslint-disable-next-line vuejs-accessibility/form-control-has-label -- aria-label reaches frappe-ui's trigger -->
        <Select
          v-model="status"
          class="w-full"
          :options="PROJECT_STATUS_OPTIONS"
          placeholder="Status"
          aria-label="Status"
        />
        <template #sizer="{ value }">
          <!-- eslint-disable-next-line vuejs-accessibility/form-control-has-label -- aria-label reaches frappe-ui's trigger -->
          <Select
            :model-value="value"
            :options="PROJECT_STATUS_OPTIONS"
            placeholder="Status"
            aria-label="Status"
          />
        </template>
      </WidestOption>
      <div class="flex shrink-0 items-center gap-1.5">
        <WidestOption :values="currencySizerValues">
          <!-- As CRM's Link field: with a value the ✕ replaces the chevron, shown on hover or focus. -->
          <div class="group/currency">
            <Combobox
              v-model="currency"
              class="w-full"
              :options="currencyOptions"
              placeholder="Currency"
              aria-label="Currency"
            >
              <template v-if="currency" #suffix="{ clear }">
                <button
                  type="button"
                  class="inline-flex size-4 shrink-0 items-center justify-center rounded-1 text-ink-gray-5 opacity-0 outline-none group-focus-within/currency:opacity-100 group-hover/currency:opacity-100 hover:text-ink-gray-7 focus-visible:ring focus-visible:ring-outline-gray-3"
                  aria-label="Clear currency"
                  @pointerdown.stop
                  @click.stop="clear()"
                >
                  <span class="lucide-x size-3.5" aria-hidden="true" />
                </button>
              </template>
            </Combobox>
          </div>
          <template #sizer="{ value }">
            <Combobox
              :model-value="value"
              :options="currencyOptions"
              placeholder="Currency"
              aria-label="Currency"
            />
          </template>
        </WidestOption>
        <InfoHoverCard :help="CURRENCY_HELP" />
      </div>
    </div>
    <div class="flex shrink-0 items-center gap-2">
      <slot name="actions" />
      <Filter
        v-model="advanced"
        :fields="filterFields"
        align="end"
        :external-filter-count="quickFilterCount"
        @clear-all="clearAll"
      >
        <template #link-value="slotProps">
          <FilterLinkValue v-bind="slotProps" />
        </template>
      </Filter>
      <ListTableMore
        v-if="!props.kanban"
        :columns="columns.columnOptions.value"
        :columns-resettable="!columns.isDefault.value"
        :sort-fields="sortFields"
        :sort="sortModel"
        :default-sort="DEFAULT_PROJECT_SORT as ListTableSort"
        @toggle-column="columns.toggle"
        @reorder-column="columns.reorder"
        @reset-columns="columns.reset"
        @update:sort="setSort"
      />
    </div>
  </div>
</template>
