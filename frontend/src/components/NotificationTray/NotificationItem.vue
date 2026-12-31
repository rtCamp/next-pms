<script setup lang="ts">
import { computed } from "vue";
import { Button, Tooltip } from "frappe-ui";
import NotificationAvatar from "./NotificationAvatar.vue";
import type { NotificationRow } from "./types";
import { notificationTimeLabel } from "./utils";

const props = defineProps<{ row: NotificationRow; now: string }>();

const emit = defineEmits<{
  open: [row: NotificationRow];
  markRead: [row: NotificationRow];
  toggleRead: [row: NotificationRow];
}>();

const entry = computed(() => props.row.entry);
const count = computed(() => props.row.entries.length);
const timeLabel = computed(() =>
  notificationTimeLabel(entry.value.createdAt, props.now),
);
const toggleLabel = computed(() =>
  props.row.read ? "Mark as unread" : "Mark as read",
);

// A modified or middle click keeps the browser's default (new tab or window) and only
// marks the row read; a plain click is left to the listener, which opens it.
function onClick(event: MouseEvent) {
  const opensElsewhere =
    event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0;
  if (opensElsewhere) {
    if (!props.row.read) emit("markRead", props.row);
    return;
  }
  event.preventDefault();
  emit("open", props.row);
}
</script>

<template>
  <div class="group relative">
    <component
      :is="entry.href ? 'a' : 'button'"
      :href="entry.href"
      :type="entry.href ? undefined : 'button'"
      class="flex w-full cursor-pointer items-start gap-2.5 rounded-5 p-2.5 text-left hover:bg-surface-gray-2 focus-visible:outline-none focus-visible:focus-ring"
      @click="onClick"
    >
      <span
        class="mt-3 size-2 shrink-0 rounded-full"
        :class="row.read ? 'bg-transparent' : 'bg-surface-blue-7'"
        aria-hidden="true"
      />
      <span v-if="!row.read" class="sr-only">Unread:</span>
      <NotificationAvatar :notification="entry" />
      <span class="flex min-w-0 flex-1 flex-col gap-1">
        <span class="flex items-baseline gap-1.5">
          <span
            v-if="entry.title"
            class="truncate text-sm"
            :class="
              row.read ? 'text-ink-gray-7' : 'font-medium text-ink-gray-8'
            "
          >
            {{ entry.title }}
          </span>
          <span v-if="count > 1" class="shrink-0 text-xs text-ink-gray-5">
            · {{ count }}
          </span>
          <span
            class="ml-auto shrink-0 text-xs text-ink-gray-5 group-focus-within:invisible group-hover:invisible"
          >
            {{ timeLabel }}
          </span>
        </span>
        <span class="text-sm leading-normal text-ink-gray-6">
          {{ entry.text }}
        </span>
        <span
          v-if="entry.opensInDesk"
          class="flex items-center gap-1 text-xs text-ink-gray-5"
        >
          <span class="lucide-arrow-up-right size-3" aria-hidden="true" />
          Opens in Desk
        </span>
      </span>
    </component>
    <div
      class="invisible absolute right-2 top-1.5 group-focus-within:visible group-hover:visible"
    >
      <Tooltip :text="toggleLabel">
        <Button
          size="sm"
          variant="ghost"
          :icon="row.read ? 'lucide-mail' : 'lucide-check'"
          :label="toggleLabel"
          @click="emit('toggleRead', row)"
        />
      </Tooltip>
    </div>
  </div>
</template>
