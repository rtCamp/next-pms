<script setup lang="ts">
import { computed } from "vue";
import { Avatar } from "frappe-ui";
import { WATCHER_STACK_SIZE } from "./constants";
import type { UserRef } from "./types";

const props = defineProps<{ users: UserRef[] }>();

const visible = computed(() => props.users.slice(0, WATCHER_STACK_SIZE));
const overflow = computed(() => props.users.length - WATCHER_STACK_SIZE);
</script>

<template>
  <div class="flex items-center -space-x-1">
    <div
      v-for="(user, index) in visible"
      :key="user.userId"
      class="rounded-full ring-1 ring-outline-base"
      :title="user.fullName"
      :style="{ zIndex: visible.length - index }"
    >
      <Avatar
        size="xs"
        shape="circle"
        :label="user.fullName"
        :image="user.image"
      />
    </div>
    <div
      v-if="overflow > 0"
      class="relative flex h-4 min-w-4 items-center justify-center rounded-full bg-surface-gray-2 px-1 text-2xs-medium tabular-nums text-ink-gray-5 ring-1 ring-outline-base"
    >
      <span aria-hidden="true">+{{ overflow }}</span>
      <span class="sr-only">{{ overflow }} more</span>
    </div>
  </div>
</template>
