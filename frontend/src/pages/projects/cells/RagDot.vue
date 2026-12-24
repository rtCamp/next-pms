<script setup lang="ts">
import { computed } from "vue";
import { cva } from "class-variance-authority";
import { RAG_STATUSES } from "../constants";
import type { RagStatus } from "../types";

const props = defineProps<{
  status?: string | null;
  /** Shown on hover, where no Tooltip wraps the dot. */
  title?: string;
}>();

const dot = cva("size-2 shrink-0 rounded-full bg-current", {
  variants: {
    status: {
      red: "text-ink-red-6",
      amber: "text-ink-amber-6",
      green: "text-ink-green-6",
    },
  },
});

const rag = computed(() => {
  const status = props.status?.toLowerCase();
  return RAG_STATUSES.find((known) => known === status) as
    RagStatus | undefined;
});
</script>

<template>
  <!-- The slot stays without a status, so names line up. -->
  <span class="flex size-4 shrink-0 items-center justify-center">
    <span
      v-if="rag"
      role="img"
      :aria-label="`RAG status: ${rag}`"
      :title="title"
      :class="dot({ status: rag })"
    />
  </span>
</template>
