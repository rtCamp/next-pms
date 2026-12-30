<script setup lang="ts">
import { Avatar } from "frappe-ui";
import type { ProjectPerson } from "../types";

withDefaults(
  defineProps<{
    person: ProjectPerson | null;
    /** The column's name, for the button's accessible name. */
    label: string;
    emptyText?: string;
  }>(),
  { emptyText: "—" },
);

const emit = defineEmits<{ filter: [person: ProjectPerson] }>();
</script>

<template>
  <span v-if="!person" class="block truncate text-base text-ink-gray-5">
    {{ emptyText }}
  </span>
  <!-- As CRM's list: a person filters the list instead of opening the row's link. -->
  <button
    v-else-if="person.user"
    type="button"
    class="flex max-w-full min-w-0 items-center gap-1.5 rounded-4 text-left focus-visible:ring focus-visible:ring-outline-gray-3 focus-visible:outline-none"
    :aria-label="`Filter by ${label.toLowerCase()}: ${person.full_name}`"
    :title="`Filter by ${person.full_name}`"
    @click.prevent.stop="emit('filter', person)"
  >
    <Avatar
      size="xs"
      shape="circle"
      :image="person.image ?? undefined"
      :label="person.full_name"
    />
    <span class="truncate text-base text-ink-gray-7">
      {{ person.full_name }}
    </span>
  </button>
  <span v-else class="flex min-w-0 items-center gap-1.5">
    <Avatar
      size="xs"
      shape="circle"
      :image="person.image ?? undefined"
      :label="person.full_name"
    />
    <span class="truncate text-base text-ink-gray-7">
      {{ person.full_name }}
    </span>
  </span>
</template>
