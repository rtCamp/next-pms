<script setup lang="ts">
import { Tooltip } from "frappe-ui";
import type { ListTableSort, ListTableSortField } from "./types";

const props = defineProps<{
  fields: ListTableSortField[];
  sort: ListTableSort | null;
  /** The sort Reset sort returns to; without one it reads Remove sort and clears it. */
  defaultSort?: ListTableSort | null;
}>();

const emit = defineEmits<{ "update:sort": [sort: ListTableSort | null] }>();

function isActive(field: ListTableSortField) {
  return !field.disabledReason && props.sort?.field === field.field;
}

// As the app's Sort control: a new field sorts descending first, and picking it again flips it.
function pick(field: ListTableSortField) {
  if (field.disabledReason) return;
  const order =
    isActive(field) && props.sort?.order === "desc" ? "asc" : "desc";
  emit("update:sort", { field: field.field, order });
}

function isDefault() {
  const fallback = props.defaultSort ?? null;
  if (!props.sort || !fallback) return !props.sort && !fallback;
  return (
    props.sort.field === fallback.field && props.sort.order === fallback.order
  );
}
</script>

<template>
  <div role="menu" aria-label="Sort" class="flex flex-col p-1">
    <Tooltip
      v-for="field in fields"
      :key="field.field"
      :text="field.disabledReason"
      :disabled="!field.disabledReason"
    >
      <!-- eslint-disable vue/no-restricted-v-bind -- stays hoverable so the tooltip says why -->
      <button
        type="button"
        role="menuitemradio"
        :aria-checked="isActive(field)"
        :aria-disabled="Boolean(field.disabledReason) || undefined"
        class="flex h-7 w-full items-center gap-2 rounded-4 px-2 text-left text-base whitespace-nowrap focus-visible:bg-surface-gray-2 focus-visible:outline-none"
        :class="
          field.disabledReason
            ? 'cursor-not-allowed text-ink-gray-4'
            : 'text-ink-gray-8 hover:bg-surface-gray-2'
        "
        @click="pick(field)"
      >
        <!-- eslint-enable vue/no-restricted-v-bind -->
        <span class="flex-1 truncate">{{ field.label }}</span>
        <span
          v-if="isActive(field)"
          class="size-3.5 shrink-0"
          :class="
            sort?.order === 'desc' ? 'lucide-arrow-down' : 'lucide-arrow-up'
          "
          aria-hidden="true"
        />
      </button>
    </Tooltip>
    <template v-if="!isDefault()">
      <div aria-hidden="true" class="my-1 border-t border-outline-gray-1" />
      <button
        type="button"
        role="menuitem"
        class="flex h-7 w-full items-center gap-2 rounded-4 px-2 text-left text-base text-ink-gray-8 hover:bg-surface-gray-2 focus-visible:bg-surface-gray-2 focus-visible:outline-none"
        @click="emit('update:sort', defaultSort ?? null)"
      >
        <span
          class="size-4 text-ink-gray-6"
          :class="defaultSort ? 'lucide-rotate-ccw' : 'lucide-x'"
          aria-hidden="true"
        />
        {{ defaultSort ? "Reset sort" : "Remove sort" }}
      </button>
    </template>
  </div>
</template>
