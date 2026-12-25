<script setup lang="ts">
import { computed } from "vue";
import { Avatar, Badge } from "frappe-ui";
import { ListCell, ListRow } from "frappe-ui/list";
import RowToggle from "./RowToggle.vue";
import { useRowClickToggle } from "./useRowClickToggle";
import StatusActionButton from "./StatusActionButton.vue";
import TimeCell from "./TimeCell.vue";
import {
  ACTION_CELL_CLASS,
  APPROVAL_STATUS_BADGE,
  DAY_CELL_CLASS,
  INDENT_CLASS,
  MEMBER_SOLID_ACTION_ICON,
  ROW_CLASS,
  toApprovalStatus,
  totalHoursClass,
} from "./constants";
import type { MemberRowProps } from "./types";

const props = withDefaults(defineProps<MemberRowProps>(), {
  level: 1,
  totalHours: "",
  hideAction: false,
});

const collapsed = defineModel<boolean>("collapsed", { default: false });
useRowClickToggle("row", () => (collapsed.value = !collapsed.value));

const emit = defineEmits<{
  /** The member's status button was pressed. */
  action: [];
  /** A day's add-time button was pressed; `date` is the cell's `date`. */
  cellClick: [dayIndex: number, date: string | undefined];
}>();

const shownStatus = computed(() => toApprovalStatus(props.status));
</script>

<template>
  <ListRow ref="row" :class="[ROW_CLASS, 'cursor-pointer']">
    <ListCell :class="['min-w-0 gap-2', INDENT_CLASS[level]]">
      <RowToggle v-model:collapsed="collapsed" :label="`Toggle ${label}`" />
      <Avatar :image="avatarUrl" :label="label" shape="circle" size="xs" />
      <span class="truncate text-base-medium text-ink-gray-8" :title="label">
        {{ label }}
      </span>
      <Badge
        v-if="shownStatus"
        class="shrink-0"
        :theme="APPROVAL_STATUS_BADGE[shownStatus].theme"
        :label="APPROVAL_STATUS_BADGE[shownStatus].label"
      />
    </ListCell>

    <ListCell
      v-for="(entry, index) in timeEntries"
      :key="index"
      :class="DAY_CELL_CLASS"
    >
      <TimeCell
        :time="entry.time"
        :disabled="entry.disabled"
        :time-class="
          shownStatus
            ? 'text-base-medium text-ink-gray-8'
            : 'text-base text-ink-gray-6'
        "
        @click="emit('cellClick', index, entry.date)"
      />
    </ListCell>

    <ListCell :class="DAY_CELL_CLASS">
      <span :class="totalHoursClass({ theme: totalHoursTheme })">
        {{ totalHours }}
      </span>
    </ListCell>

    <ListCell :class="ACTION_CELL_CLASS">
      <StatusActionButton
        v-if="!hideAction && shownStatus"
        :status="shownStatus"
        :label="APPROVAL_STATUS_BADGE[shownStatus].label"
        :solid-icon="MEMBER_SOLID_ACTION_ICON[shownStatus]"
        @press="emit('action')"
      />
    </ListCell>
  </ListRow>
</template>
