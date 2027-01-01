<script setup lang="ts">
import { computed } from "vue";
import { TextInput, Tooltip } from "frappe-ui";
import type { ListTableSearchOperator } from "./types";

defineProps<{
  /** Placeholder and accessible name, e.g. "Project name". */
  label: string;
}>();

const text = defineModel<string>({ required: true });
const operator = defineModel<ListTableSearchOperator>("operator", {
  default: "like",
});

const operatorLabel = computed(() =>
  operator.value === "equals" ? "Equals" : "Like",
);

function toggle() {
  operator.value = operator.value === "equals" ? "like" : "equals";
}
</script>

<template>
  <!-- CRM's quick filter: the ≈ (Like) / = (Equals) toggle sits in the field's prefix. -->
  <!-- eslint-disable better-tailwindcss/no-restricted-classes -- TextInput has no prop to size its input from its text -->
  <TextInput
    v-model="text"
    class="shrink-0 [&_[data-slot=control]]:[field-sizing:content]"
    size="sm"
    type="search"
    :placeholder="label"
    :aria-label="label"
  >
    <!-- eslint-enable better-tailwindcss/no-restricted-classes -->
    <template #prefix>
      <Tooltip :text="operatorLabel">
        <button
          type="button"
          class="-ml-1 grid size-5 place-items-center rounded-3 text-xs font-medium text-ink-gray-5 hover:bg-surface-gray-4 hover:text-ink-gray-8 focus-visible:ring focus-visible:ring-outline-gray-3 focus-visible:outline-none"
          :aria-label="`Match: ${operatorLabel}`"
          @click.stop="toggle"
        >
          {{ operator === "equals" ? "=" : "≈" }}
        </button>
      </Tooltip>
    </template>
  </TextInput>
</template>
