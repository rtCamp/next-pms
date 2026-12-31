<script setup lang="ts">
import { InfoHoverCard } from "@/components/InfoHoverCard";

defineProps<{
  /** A `lucide-*` icon class. */
  icon: string;
  /** Shown in a tooltip from an info icon after the text. */
  tooltip?: string;
  /** Wraps long text instead of cutting it off. */
  wrap?: boolean;
}>();

defineSlots<{ default: () => unknown }>();
</script>

<template>
  <div class="flex items-center gap-2">
    <span
      :class="icon"
      class="size-4 shrink-0 text-ink-gray-6"
      aria-hidden="true"
    />
    <span
      class="text-sm text-ink-gray-6"
      :class="wrap ? 'min-w-0 break-words' : 'truncate'"
    >
      <slot />
    </span>
    <InfoHoverCard v-if="tooltip" :tooltip="tooltip" />
  </div>
</template>
