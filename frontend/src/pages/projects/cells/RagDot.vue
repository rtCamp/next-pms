<script setup lang="ts">
import { computed } from "vue";
import { cva } from "class-variance-authority";
import { RAG_LABELS, RAG_STATUSES } from "../constants";
import type { RagStatus } from "../types";

const props = defineProps<{
  status?: string | null;
  /** Beside text that already names the status, e.g. a filter option. */
  decorative?: boolean;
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
const label = computed(() =>
  rag.value ? `Health: ${RAG_LABELS[rag.value]}` : "",
);
</script>

<template>
  <span v-if="rag" class="flex size-4 shrink-0 items-center justify-center">
    <span v-if="decorative" aria-hidden="true" :class="dot({ status: rag })" />
    <span
      v-else
      role="img"
      :aria-label="label"
      :title="label"
      :class="dot({ status: rag })"
    />
  </span>
</template>
