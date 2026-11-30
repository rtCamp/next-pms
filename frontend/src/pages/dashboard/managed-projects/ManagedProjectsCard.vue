<script setup lang="ts">
import { computed } from "vue";
import { Skeleton, Tooltip } from "frappe-ui";
import {
  List,
  ListCell,
  ListHeader,
  ListHeaderCell,
  ListRow,
  ListRows,
} from "frappe-ui/list";
import { InfoHoverCard } from "@/components/InfoHoverCard";
import { useSavedState } from "@/composables/useSavedState";
import { MANAGED_PROJECTS_CUSTOMERS_KEY } from "@/pages/dashboard/constants";
import { useDashboardCall } from "@/pages/dashboard/dashboardCall";
import {
  MANAGED_PROJECTS_HELP,
  MANAGED_PROJECTS_HOURS_TOOLTIP,
} from "@/pages/dashboard/help";
import WidgetFilter from "@/pages/dashboard/WidgetFilter.vue";
import { formatHours } from "@/utils/format";
import HoursBurnBar from "./HoursBurnBar.vue";
import {
  customerOptions as toCustomerOptions,
  filterByCustomers,
  type ProjectSummary,
} from "./projects";

defineOptions({ inheritAttrs: false });

const COLUMNS = [
  { label: "Projects", width: "minmax(200px, 1fr)" },
  {
    label: "Remaining",
    width: "96px",
    align: "right",
    help: MANAGED_PROJECTS_HELP.remaining,
  },
  {
    label: "Hours Burn",
    width: "140px",
    help: MANAGED_PROJECTS_HELP.hoursBurn,
  },
  {
    label: "Billable (last week)",
    width: "160px",
    align: "right",
    tooltip: MANAGED_PROJECTS_HOURS_TOOLTIP,
  },
  {
    label: "Non-billable (last week)",
    width: "176px",
    align: "right",
    tooltip: MANAGED_PROJECTS_HOURS_TOOLTIP,
  },
];

const projects = useDashboardCall<ProjectSummary[]>(
  "get_my_projects_summary",
  () => ({ days: 7 }),
);
const selectedCustomers = useSavedState<string[]>(
  MANAGED_PROJECTS_CUSTOMERS_KEY,
  [],
);

const customerOptions = computed(() => toCustomerOptions(projects.data ?? []));
const rows = computed(() =>
  filterByCustomers(
    projects.data ?? [],
    selectedCustomers.value,
    customerOptions.value.length,
  ),
);
</script>

<template>
  <div
    v-if="projects.loading && !projects.data"
    class="flex flex-col gap-3 p-1"
    aria-busy="true"
  >
    <div class="flex items-center justify-between gap-4">
      <Skeleton class="h-6 w-40" />
      <Skeleton class="h-8 w-36 shrink-0" />
    </div>
    <div class="flex flex-col gap-2">
      <Skeleton v-for="row in 5" :key="row" class="h-8 w-full" />
    </div>
  </div>
  <template v-else>
    <div class="flex items-center justify-between gap-4">
      <h3 class="text-lg-semibold text-ink-gray-8">Managed projects</h3>
      <WidgetFilter
        v-model="selectedCustomers"
        noun="customer"
        :options="customerOptions"
      />
    </div>
    <p v-if="!rows.length" class="py-8 text-center text-base text-ink-gray-5">
      No assigned projects.
    </p>
    <div v-else class="overflow-x-auto">
      <List
        :columns="COLUMNS.map((column) => column.width)"
        aria-label="Managed projects"
        :row-height="40"
        class="min-w-min list-row-px-2"
      >
        <ListHeader>
          <ListHeaderCell
            v-for="column in COLUMNS"
            :key="column.label"
            :class="column.align === 'right' && 'justify-end'"
          >
            <Tooltip :text="column.tooltip" :disabled="!column.tooltip">
              <span class="truncate text-sm text-ink-gray-5">
                {{ column.label }}
              </span>
            </Tooltip>
            <template v-if="column.help" #suffix>
              <InfoHoverCard :help="column.help" />
            </template>
          </ListHeaderCell>
        </ListHeader>
        <ListRows v-slot="{ item }" :items="rows">
          <ListRow>
            <ListCell class="min-w-0 gap-2">
              <span
                class="lucide-folder size-4 shrink-0 text-ink-gray-5"
                aria-hidden="true"
              />
              <span class="truncate text-base-medium text-ink-gray-7">
                {{ item.project_name }}
              </span>
            </ListCell>
            <ListCell class="justify-end">
              <span class="truncate text-base text-ink-gray-6">
                {{ formatHours(item.total_hours_remaining) }}
              </span>
            </ListCell>
            <ListCell>
              <HoursBurnBar
                :used="item.actual_time"
                :total="item.total_hours_purchased"
              />
            </ListCell>
            <ListCell class="justify-end">
              <span class="truncate text-base text-ink-gray-6">
                {{ formatHours(item.billable_hours) }}
              </span>
            </ListCell>
            <ListCell class="justify-end">
              <span class="truncate text-base text-ink-gray-6">
                {{ formatHours(item.non_billable_hours) }}
              </span>
            </ListCell>
          </ListRow>
        </ListRows>
      </List>
    </div>
  </template>
</template>
