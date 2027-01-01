<script setup lang="ts">
import { Button } from "frappe-ui";
import NotificationAvatar from "./NotificationAvatar.vue";
import type { NotificationEntry } from "./types";

defineProps<{ notification: NotificationEntry }>();

const emit = defineEmits<{
  open: [notification: NotificationEntry];
  viewAll: [];
  /** vue-sonner's listener on a custom toast; closes it. */
  closeToast: [];
}>();
</script>

<!--
  The body of a `toast.custom` toast for a new notification. frappe-ui's toast is a
  one-line dark bar; this one carries the sender and two actions, as the tray does.
-->
<template>
  <div
    role="status"
    class="flex w-85 items-start gap-2.5 rounded-8 bg-surface-elevation-3 p-3 shadow-xl ring-1 ring-outline-gray-1"
  >
    <NotificationAvatar
      :notification="notification"
      badge-class="bg-surface-elevation-3"
    />
    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <span v-if="notification.title" class="text-sm-medium text-ink-gray-8">
        {{ notification.title }}
      </span>
      <span class="text-sm text-ink-gray-6">{{ notification.text }}</span>
      <div class="mt-1 flex gap-2">
        <Button
          variant="solid"
          label="Open"
          @click="
            emit('open', notification);
            emit('closeToast');
          "
        />
        <Button
          label="View all"
          @click="
            emit('viewAll');
            emit('closeToast');
          "
        />
      </div>
    </div>
    <Button
      size="sm"
      variant="ghost"
      icon="lucide-x"
      label="Dismiss"
      @click="emit('closeToast')"
    />
  </div>
</template>
