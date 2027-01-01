<script setup lang="ts">
import { computed } from "vue";
import { Badge } from "frappe-ui";
import { ListCell, ListRow } from "frappe-ui/list";
import { ApprovalStatus } from "@/components/ApprovalStatus";
import RowToggle from "./RowToggle.vue";
import { useRowClickToggle } from "./useRowClickToggle";
import StatusActionButton from "./StatusActionButton.vue";
import {
  ACTION_CELL_CLASS,
  APPROVAL_STATUS_BADGE,
  DAY_CELL_CLASS,
  INDENT_CLASS,
  ROW_CLASS,
  SOLID_ACTION_ICON,
  SUBMIT_ACTION_LABEL,
  toApprovalStatus,
  totalHoursClass,
} from "./constants";
import type { WeekRowProps } from "./types";

const props = withDefaults(defineProps<WeekRowProps>(), {
  level: 0,
  label: "This Week",
  thisWeek: false,
  today: "",
  totalHours: "",
});

const collapsed = defineModel<boolean>("collapsed", { default: false });
useRowClickToggle("row", () => (collapsed.value = !collapsed.value));

const emit = defineEmits<{
  /** The week's submit or resubmit button was pressed. */
  submit: [];
}>();

const shownStatus = computed(() => toApprovalStatus(props.status));

const submitLabel = computed(
  () => shownStatus.value && SUBMIT_ACTION_LABEL[shownStatus.value],
);

// The resubmit icon is greyed on an open, earlier rejected week.
const actionIconClass = computed(() =>
  shownStatus.value === "Rejected" && !props.thisWeek && !collapsed.value
    ? "text-ink-gray-5"
    : undefined,
);
</script>

<template>
  <ListRow ref="row" :class="[ROW_CLASS, 'cursor-pointer bg-surface-gray-1']">
    <ListCell :class="['min-w-0 gap-2', INDENT_CLASS[level]]">
      <RowToggle v-model:collapsed="collapsed" :label="`Toggle ${label}`" />
      <span class="truncate text-base-medium text-ink-gray-8">
        {{ label }}
      </span>
      <Badge
        v-if="shownStatus"
        class="shrink-0"
        :theme="APPROVAL_STATUS_BADGE[shownStatus].theme"
        :label="APPROVAL_STATUS_BADGE[shownStatus].label"
      />
      <span
        v-if="badgeLabel"
        class="shrink-0 whitespace-nowrap text-sm text-ink-gray-5"
      >
        {{ badgeLabel }}
      </span>
    </ListCell>

    <template v-if="!collapsed">
      <ListCell v-for="date in dates" :key="date" :class="DAY_CELL_CLASS">
        <span
          v-if="thisWeek && date === today"
          class="inline-flex h-7 items-center whitespace-nowrap rounded-4 bg-surface-gray-10 px-2 text-sm text-ink-base"
          aria-current="date"
        >
          {{ date }}
        </span>
        <span v-else class="whitespace-nowrap text-sm text-ink-gray-5">
          {{ date }}
        </span>
      </ListCell>
    </template>
    <template v-else>
      <ListCell v-for="date in dates" :key="date" />
    </template>

    <ListCell :class="DAY_CELL_CLASS">
      <span v-if="!collapsed" class="text-base-medium text-ink-gray-5">
        Total
      </span>
      <span
        v-else-if="shownStatus"
        :class="totalHoursClass({ theme: totalHoursTheme })"
      >
        {{ totalHours }}
      </span>
    </ListCell>

    <ListCell :class="ACTION_CELL_CLASS">
      <StatusActionButton
        v-if="shownStatus && submitLabel"
        :status="shownStatus"
        :label="submitLabel"
        :solid-icon="SOLID_ACTION_ICON[shownStatus]"
        :icon-class="actionIconClass"
        @press="emit('submit')"
      />
      <ApprovalStatus v-else-if="shownStatus" :status="shownStatus" />
    </ListCell>
  </ListRow>
</template>
