<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import { Breadcrumbs, Button, Dropdown } from "frappe-ui";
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
  <div class="flex min-w-0 items-center gap-1">
    <Breadcrumbs
      :items="[{ label: 'Timesheets' }, { label: activeView.label }]"
    />
    <Dropdown v-if="canReview" :options="viewOptions" align="start">
      <Button
        variant="ghost"
        icon="lucide-chevron-down"
        label="Switch timesheets view"
        tooltip="Switch view"
      />
    </Dropdown>
  </div>
</template>
