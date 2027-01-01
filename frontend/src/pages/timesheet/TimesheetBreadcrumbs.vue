<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import { Button, Dropdown } from "frappe-ui";
import { useSession } from "@/session";
import { TIMESHEET_VIEWS } from "./constants";

const route = useRoute();
const session = useSession();

const canReview = computed(() => session.can("team_timesheet_pages"));

const activeView = computed(
  () =>
    TIMESHEET_VIEWS.find((view) => view.routeName === route.name) ??
    TIMESHEET_VIEWS[0],
);

const viewOptions = computed(() =>
  TIMESHEET_VIEWS.map((view) => ({
    label: view.label,
    icon: view.icon,
    selected: view.key === activeView.value.key,
    route: {
      name: view.routeName,
      query:
        view.key === "team" && session.employee
          ? { reportsTo: session.employee }
          : {},
    },
  })),
);
</script>

<template>
  <nav aria-label="Breadcrumb" class="flex min-w-0 items-center">
    <span class="px-0.5 py-1 text-lg-medium text-ink-gray-5">Timesheets</span>
    <span class="mx-0.5 text-base text-ink-gray-4" aria-hidden="true">/</span>
    <Dropdown v-if="canReview" :options="viewOptions" align="start">
      <Button variant="ghost" class="h-auto min-w-0 rounded-4 px-0.5 py-1">
        <span
          class="flex min-w-0 items-center gap-1 text-lg-medium text-ink-gray-9"
        >
          <span
            :class="[activeView.icon, 'size-4 shrink-0']"
            aria-hidden="true"
          />
          <span class="truncate">{{ activeView.label }}</span>
          <span
            class="lucide-chevron-down size-4 shrink-0"
            aria-hidden="true"
          />
        </span>
      </Button>
    </Dropdown>
    <span
      v-else
      aria-current="page"
      class="truncate px-0.5 py-1 text-lg-medium text-ink-gray-9"
    >
      {{ activeView.label }}
    </span>
  </nav>
</template>
