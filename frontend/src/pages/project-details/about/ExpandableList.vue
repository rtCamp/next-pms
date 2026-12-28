<script setup lang="ts" generic="T">
import { computed, ref } from "vue";
import { Button } from "frappe-ui";
import { VISIBLE_ROWS } from "./constants";

const props = defineProps<{
  items: T[];
  /** Plural noun for the "+N more" button, e.g. `"members"`. */
  itemLabel: string;
  itemKey: (item: T) => string;
}>();

defineSlots<{ default: (props: { item: T }) => unknown }>();

const expanded = ref(false);
const remaining = computed(() =>
  Math.max(0, props.items.length - VISIBLE_ROWS),
);
const shown = computed(() =>
  expanded.value ? props.items : props.items.slice(0, VISIBLE_ROWS),
);
</script>

<template>
  <div class="flex flex-col gap-1">
    <!-- eslint-disable better-tailwindcss/no-restricted-classes -- a thin scrollbar; no utility for scrollbar-width -->
    <div
      :class="[
        'flex flex-col',
        expanded && 'max-h-32 overflow-y-auto pr-1 [scrollbar-width:thin]',
      ]"
    >
      <!-- eslint-enable better-tailwindcss/no-restricted-classes -->
      <div v-for="item in shown" :key="itemKey(item)">
        <slot :item="item" />
      </div>
    </div>
    <div v-if="remaining > 0" class="flex">
      <Button
        variant="ghost"
        size="sm"
        :label="expanded ? 'Show less' : `+${remaining} more ${itemLabel}`"
        :icon-right="expanded ? 'lucide-chevron-up' : 'lucide-chevron-down'"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      />
    </div>
  </div>
</template>
