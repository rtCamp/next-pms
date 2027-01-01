<script setup lang="ts">
import { computed } from "vue";
import { dayjs } from "frappe-ui";
import { BudgetBurnBar } from "@/components/BudgetBurnBar";
import { formatNumber } from "@/utils/format";
import { formatFullDate, formatWholeAmount } from "../format";
import type {
  ProjectListColumn,
  ProjectListItem,
  ProjectPerson,
} from "../types";
import PersonCell from "./PersonCell.vue";
import PhaseCell from "./PhaseCell.vue";
import RagDot from "./RagDot.vue";

const props = defineProps<{
  project: ProjectListItem;
  column: ProjectListColumn;
}>();

const emit = defineEmits<{
  /** A person cell filters the list by that person, as in CRM. */
  filterByPerson: [person: ProjectPerson];
}>();

const AMOUNT_KEYS = [
  "burn_rate_per_week",
  "total_budget",
  "lifetime_value_to_date",
] as const;
const TEXT_KEYS = ["project_type", "customer", "client_poc_name"] as const;
const DATE_KEYS = ["start_date", "end_date", "contract_end_date"] as const;

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function includes<K extends string>(keys: readonly K[], key: string): key is K {
  return (keys as readonly string[]).includes(key);
}

/** Plain text for the simple columns; `null` for the ones drawn below. */
const text = computed<{ value: string; empty: boolean; red?: boolean } | null>(
  () => {
    const { project, column } = props;
    const key = column.key;
    if (includes(AMOUNT_KEYS, key)) {
      const value = project[key];
      return isNumber(value) && value !== 0
        ? { value: formatWholeAmount(value, project.currency), empty: false }
        : { value: "—", empty: true };
    }
    if (key === "profit_margin") {
      const value = project.profit_margin;
      return isNumber(value)
        ? { value: `${formatNumber(value)}%`, empty: false, red: value < 0 }
        : { value: "—", empty: true };
    }
    if (includes(TEXT_KEYS, key)) {
      const value =
        key === "customer"
          ? project.customer_name || project.customer
          : project[key];
      return value ? { value, empty: false } : { value: "—", empty: true };
    }
    if (includes(DATE_KEYS, key)) {
      const value = project[key];
      return value
        ? { value: formatFullDate(value), empty: false }
        : { value: "—", empty: true };
    }
    if (key === "cost_burn_percent" && !project.cost_burn) {
      return { value: "—", empty: true };
    }
    return null;
  },
);

const milestone = computed(() => {
  const date = props.project.next_milestone;
  if (!date) return null;
  return {
    text: formatFullDate(date),
    overdue: dayjs(date, "YYYY-MM-DD").isBefore(dayjs(), "day"),
  };
});

const costBurn = computed(() => {
  if (!props.project.cost_burn) return null;
  const { cost_accrued, cost_forecasted, target_cost, total_budget } =
    props.project.cost_burn;
  const percent = (value: number) =>
    total_budget > 0 ? (value / total_budget) * 100 : 0;
  return {
    value: percent(cost_accrued),
    secondaryValue: percent(cost_forecasted),
    markerValue: percent(target_cost),
  };
});
</script>

<template>
  <span v-if="column.key === 'name'" class="flex min-w-0 items-center gap-1.5">
    <RagDot :status="project.rag_status" />
    <span
      class="truncate text-base text-ink-gray-8"
      :title="project.project_name"
    >
      {{ project.project_name }}
    </span>
  </span>
  <PhaseCell v-else-if="column.key === 'phase'" :phase="project.phase" />
  <div
    v-else-if="column.key === 'cost_burn_percent' && costBurn"
    class="w-full pr-2"
  >
    <BudgetBurnBar v-bind="costBurn" size="sm" />
  </div>
  <template v-else-if="column.key === 'next_milestone'">
    <span
      v-if="milestone"
      class="flex min-w-0 items-center gap-1.5 text-base tabular-nums"
      :class="milestone.overdue ? 'text-ink-red-6' : 'text-ink-gray-7'"
    >
      <span
        v-if="milestone.overdue"
        class="lucide-triangle-alert size-4 shrink-0"
        aria-hidden="true"
      />
      <span class="truncate">{{ milestone.text }}</span>
      <span v-if="milestone.overdue" class="sr-only">(overdue)</span>
    </span>
    <span v-else class="text-base text-ink-gray-5">—</span>
  </template>
  <PersonCell
    v-else-if="column.key === 'project_manager'"
    :person="project.project_manager"
    :label="column.label"
    @filter="emit('filterByPerson', $event)"
  />
  <PersonCell
    v-else-if="column.key === 'engineering_manager'"
    :person="project.engineering_manager"
    :label="column.label"
    empty-text="Not assigned"
    @filter="emit('filterByPerson', $event)"
  />
  <span
    v-else-if="text"
    class="block truncate text-base"
    :class="[
      text.empty ? 'text-ink-gray-5' : 'text-ink-gray-7',
      text.red && 'text-ink-red-6',
      column.align === 'end' && 'tabular-nums',
    ]"
  >
    {{ text.value }}
  </span>
</template>
