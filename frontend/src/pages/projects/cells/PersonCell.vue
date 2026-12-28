<script setup lang="ts">
import { ref, useTemplateRef } from "vue";
import { Avatar, Tooltip } from "frappe-ui";
import type { ProjectPerson } from "../types";

withDefaults(
  defineProps<{
    person: ProjectPerson | null;
    /** Text when nobody is set. */
    empty?: string;
  }>(),
  { empty: "—" },
);

const label = useTemplateRef("label");
const truncated = ref(false);

function measure() {
  const element = label.value;
  truncated.value = Boolean(
    element && element.scrollWidth > element.clientWidth,
  );
}
</script>

<template>
  <span
    v-if="!person"
    class="block truncate text-base"
    :class="empty === '—' ? 'text-ink-gray-7' : 'text-ink-gray-5'"
  >
    {{ empty }}
  </span>
  <Tooltip v-else-if="person.user" :text="person.user">
    <a
      :href="`/desk/user/${encodeURIComponent(person.user)}`"
      class="flex w-fit min-w-0 items-center gap-2 rounded-4"
    >
      <Avatar
        size="xs"
        shape="circle"
        :image="person.image ?? undefined"
        :label="person.full_name"
      />
      <span class="truncate text-base text-ink-gray-7">{{
        person.full_name
      }}</span>
    </a>
  </Tooltip>
  <Tooltip v-else :text="person.full_name" :disabled="!truncated">
    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions, vuejs-accessibility/mouse-events-have-key-events -- hover only measures for the tooltip -->
    <div class="flex w-fit min-w-0 items-center gap-2" @mouseenter="measure">
      <Avatar
        size="xs"
        shape="circle"
        :image="person.image ?? undefined"
        :label="person.full_name"
      />
      <span ref="label" class="truncate text-base text-ink-gray-7">{{
        person.full_name
      }}</span>
    </div>
  </Tooltip>
</template>
