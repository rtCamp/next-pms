<script setup lang="ts">
import { computed } from "vue";
import { Avatar } from "frappe-ui";
import { cn } from "@/utils/cn";
import type { NotificationEntry } from "./types";
import { avatarTheme, notificationIcon } from "./utils";

const props = defineProps<{
  notification: Pick<NotificationEntry, "category" | "sender">;
  /** Background of the category badge; matches the surface the avatar sits on. */
  badgeClass?: string;
}>();

const icon = computed(() => notificationIcon(props.notification));
</script>

<!--
  Avatar's own indicator slot holds an 8px dot, too small for an icon, so the category
  badge sits over the corner instead.
-->
<template>
  <span v-if="notification.sender" class="relative size-8 shrink-0">
    <Avatar
      size="xl"
      :label="notification.sender.name"
      :image="notification.sender.image"
      :theme="avatarTheme(notification.sender.name)"
    />
    <span
      :class="
        cn(
          'absolute -bottom-1 -right-1 flex size-4 items-center justify-center rounded-full bg-surface-elevation-2',
          badgeClass,
        )
      "
      aria-hidden="true"
    >
      <span :class="icon" class="size-3 text-ink-gray-6" />
    </span>
  </span>
  <span
    v-else
    class="flex size-8 shrink-0 items-center justify-center rounded-6 bg-surface-gray-2 text-ink-gray-7"
    aria-hidden="true"
  >
    <span :class="icon" class="size-4.5" />
  </span>
</template>
