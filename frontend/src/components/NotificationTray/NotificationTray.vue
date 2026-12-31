<script setup lang="ts">
import { computed, h } from "vue";
import {
  Button,
  dayjs,
  Dropdown,
  ScrollArea,
  TabButtons,
  Tooltip,
} from "frappe-ui";
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from "reka-ui";
import { InfoHoverCard } from "@/components/InfoHoverCard";
import { CATEGORY_OPTIONS } from "./constants";
import NotificationItem from "./NotificationItem.vue";
import type {
  NotificationCategory,
  NotificationRow,
  NotificationTab,
  NotificationTrayProps,
} from "./types";
import { emptyState, groupNotifications } from "./utils";

const props = withDefaults(defineProps<NotificationTrayProps>(), {
  open: false,
  tab: "all",
  category: "",
  unreadCount: 0,
  total: 0,
  offsetClass: "left-0",
});

const emit = defineEmits<{
  "update:open": [open: boolean];
  "update:tab": [tab: NotificationTab];
  "update:category": [category: NotificationCategory | ""];
  markAllRead: [];
  /** Open the row's page; covers every notification collapsed into it. */
  open: [row: NotificationRow];
  /** Mark the row read without opening it (a link opened in a new tab). */
  markRead: [row: NotificationRow];
  /** Mark the row read, or unread when it is read. */
  toggleRead: [row: NotificationRow];
  loadMore: [];
}>();

// Focusing the first button would open its "Mark all as read" tooltip on every open.
function focusPanel(event: Event) {
  event.preventDefault();
  (event.target as HTMLElement | null)?.focus();
}

const now = computed(() => props.now ?? dayjs().format());
const groups = computed(() =>
  groupNotifications(props.notifications, now.value),
);
const empty = computed(() => emptyState(props.tab, props.category));
const hasMore = computed(
  () =>
    props.notifications.length > 0 && props.total > props.notifications.length,
);

const tabs = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
];

const selectedCategory = computed(
  () =>
    CATEGORY_OPTIONS.find((option) => option.value === props.category) ??
    CATEGORY_OPTIONS[0]!,
);
const categoryMenu = computed(() =>
  CATEGORY_OPTIONS.map((option) => ({
    label: option.label,
    icon: option.icon,
    selected: option.value === props.category,
    onClick: () => emit("update:category", option.value),
    slots:
      option.value === props.category
        ? {
            suffix: () =>
              h("span", {
                class: "lucide-check size-4 text-ink-gray-7",
                "aria-hidden": "true",
              }),
          }
        : undefined,
  })),
);

function showAll() {
  emit("update:tab", "all");
  emit("update:category", "");
}

const fade = {
  enterActiveClass: "transition-opacity duration-200 ease-out",
  enterFromClass: "opacity-0",
  leaveActiveClass: "transition-opacity duration-200 ease-in",
  leaveToClass: "opacity-0",
};
</script>

<!--
  Built on reka-ui's Dialog primitives (what frappe-ui Dialog wraps) because frappe-ui
  Dialog always centres its card and covers the whole viewport; the tray is a full-height
  panel docked to the sidebar's right edge.
-->
<template>
  <DialogRoot :open="open" @update:open="emit('update:open', $event)">
    <DialogPortal>
      <Transition v-bind="fade">
        <DialogOverlay
          class="fixed inset-y-0 right-0 z-40 bg-black-overlay-200 dark:bg-black-overlay-700"
          :class="offsetClass"
        />
      </Transition>
      <Transition v-bind="fade">
        <DialogContent
          class="fixed inset-y-0 z-50 flex w-90 flex-col bg-surface-elevation-2 shadow-xl outline-none"
          :class="offsetClass"
          @open-auto-focus="focusPanel"
        >
          <div class="flex items-center justify-between gap-2 px-4 pb-2 pt-4">
            <div class="flex min-w-0 items-center gap-1.5">
              <DialogTitle class="text-base-medium text-ink-gray-8">
                Notifications
              </DialogTitle>
              <InfoHoverCard v-if="help" :help="help" />
            </div>
            <DialogDescription class="sr-only">
              Your notifications, newest first
            </DialogDescription>
            <div class="flex items-center gap-0.5">
              <Tooltip text="Mark all as read">
                <Button
                  variant="ghost"
                  icon="lucide-check-check"
                  label="Mark all as read"
                  :disabled="!unreadCount"
                  @click="emit('markAllRead')"
                />
              </Tooltip>
              <DialogClose as-child>
                <Button
                  variant="ghost"
                  icon="lucide-x"
                  label="Close notifications tray"
                />
              </DialogClose>
            </div>
          </div>

          <div class="flex items-center justify-between gap-2 px-4 pb-2">
            <TabButtons
              :options="tabs"
              :model-value="tab"
              aria-label="Show"
              @update:model-value="
                emit('update:tab', $event as NotificationTab)
              "
            >
              <template #suffix="{ button }">
                <span
                  v-if="button.value === 'unread' && unreadCount"
                  class="text-xs text-ink-gray-5"
                >
                  {{ unreadCount }}
                </span>
              </template>
            </TabButtons>
            <Dropdown
              :options="categoryMenu"
              align="end"
              :button="{
                label: selectedCategory.label,
                iconLeft: selectedCategory.icon,
                iconRight: 'lucide-chevron-down',
                variant: 'subtle',
              }"
            />
          </div>

          <ScrollArea class="min-h-0 flex-1">
            <div
              v-if="!loading && !groups.length"
              class="flex flex-col items-center gap-2 px-6 pt-18 text-center"
            >
              <span
                class="flex size-10 items-center justify-center rounded-full bg-surface-gray-2"
                aria-hidden="true"
              >
                <span :class="empty.icon" class="size-5 text-ink-gray-5" />
              </span>
              <p class="text-base-medium text-ink-gray-8">{{ empty.title }}</p>
              <p class="text-sm text-ink-gray-5">{{ empty.text }}</p>
              <Button
                v-if="empty.canReset"
                label="Show all notifications"
                @click="showAll"
              />
            </div>
            <section
              v-for="(group, index) in groups"
              :key="group.label"
              class="flex flex-col px-2 pb-2"
              :aria-labelledby="`notifications-day-${index}`"
            >
              <h3
                :id="`notifications-day-${index}`"
                class="px-2.5 pb-1 pt-2 text-xs-medium text-ink-gray-5"
              >
                {{ group.label }}
              </h3>
              <ul class="flex flex-col">
                <li v-for="row in group.rows" :key="row.entry.id">
                  <NotificationItem
                    :row="row"
                    :now="now"
                    @open="emit('open', $event)"
                    @mark-read="emit('markRead', $event)"
                    @toggle-read="emit('toggleRead', $event)"
                  />
                </li>
              </ul>
            </section>
            <div
              v-if="hasMore"
              class="flex flex-col items-center gap-1 px-4 pb-4 pt-1"
            >
              <Button
                variant="ghost"
                label="Load older notifications"
                :loading="loading"
                @click="emit('loadMore')"
              />
              <span class="text-xs text-ink-gray-5">
                {{ notifications.length }} of {{ total }} loaded
              </span>
            </div>
          </ScrollArea>
        </DialogContent>
      </Transition>
    </DialogPortal>
  </DialogRoot>
</template>
