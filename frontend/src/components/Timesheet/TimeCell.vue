<script setup lang="ts">
import { computed } from "vue";
import { Button } from "frappe-ui";

const props = defineProps<{
  /** Hours, e.g. `"02:30"`. An empty string shows a dash. */
  time: string;
  /** Turns the button off. */
  disabled?: boolean;
  /** Keeps the button focusable but marks it unavailable for adding time. */
  locked?: boolean;
  /** Marks the time as non-billable with a dot under it. */
  nonBillable?: boolean;
  /** Weight and colour of the hours. */
  timeClass?: string;
}>();

const canAdd = computed(() => !props.disabled && !props.locked);
</script>

<template>
  <!-- eslint-disable vue/no-restricted-v-bind -- a locked cell with time stays focusable so its entries can be opened -->
  <Button
    variant="ghost"
    size="sm"
    class="group/cell relative min-w-14 lining-nums tabular-nums aria-disabled:cursor-not-allowed aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent"
    :disabled="disabled"
    :aria-disabled="locked || undefined"
    :aria-label="time === '' ? 'Add time' : undefined"
  >
    <!-- eslint-enable vue/no-restricted-v-bind -->
    <template v-if="time === ''">
      <span
        class="text-ink-gray-4"
        :class="canAdd && 'group-hover/cell:invisible'"
        aria-hidden="true"
      >
        -
      </span>
      <span
        v-if="canAdd"
        class="lucide-plus absolute inset-0 m-auto hidden size-4 text-ink-gray-6 group-hover/cell:block"
        aria-hidden="true"
      />
    </template>
    <span v-else :class="timeClass">{{ time }}</span>
    <span
      v-if="nonBillable"
      class="absolute bottom-0 left-1/2 block size-1 -translate-x-1/2 rounded-full bg-surface-amber-7"
      role="img"
      aria-label="Non-billable"
    />
  </Button>
</template>
