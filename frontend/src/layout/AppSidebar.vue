<script setup lang="ts">
import {
  computed,
  h,
  onScopeDispose,
  ref,
  useTemplateRef,
  watch,
  type ComponentPublicInstance,
} from "vue";
import { useRoute } from "vue-router";
import {
  Badge,
  Sidebar,
  SidebarCollapseToggle,
  SidebarHeader,
  SidebarItem,
  useColorScheme,
  useKeyboardShortcut,
} from "frappe-ui";
import { HelpPanel } from "@/components/HelpPanel";
import {
  NotificationTray,
  type NotificationRow,
} from "@/components/NotificationTray";
import { useNotifications } from "@/composables/useNotifications";
import { useWhatsNew } from "@/composables/useWhatsNew";
import type { Capabilities, Role } from "@/session";
import logo from "@/assets/logo.svg";
import { rememberColorScheme } from "@/utils/theme";
import { SIDEBAR_COLLAPSED_KEY, WHATS_NEW_PATH } from "./constants";
import AppSidebarSection from "./AppSidebarSection.vue";
import GlobalSearch from "./GlobalSearch.vue";
import { GENERAL_TIPS, NOTIFICATIONS_HELP, tipsForRoute } from "./help";
import SettingsModal from "./settings/SettingsModal.vue";
import {
  computeSearchItems,
  computeSections,
  type NavAction,
  type NavItem,
} from "./sidebarSections";
import UnreadDot from "./UnreadDot.vue";
import { usePreloadRoute } from "./usePreloadRoute";
import WhatsNewMenuLabel from "./WhatsNewMenuLabel.vue";

const props = defineProps<{
  /** Matched with the capabilities against the help tips' `roles`. */
  roles: readonly Role[];
  capabilities: Capabilities;
  employee?: string | null;
  employeeName?: string;
}>();

const emit = defineEmits<{ logout: [] }>();

defineOptions({ inheritAttrs: false });

const { resolvedColorScheme, toggleColorScheme } = useColorScheme();
const preload = usePreloadRoute();
const notifications = useNotifications();
const { trayOpen, unreadCount } = notifications;
const whatsNew = useWhatsNew();

const nav = computed(() => computeSections(props.capabilities, props.employee));
const topItems = computed(() => nav.value.topItems);
const sections = computed(() => nav.value.sections);
const hasNotifications = computed(() =>
  topItems.value.some(
    (item) => "action" in item && item.action === "notifications",
  ),
);

function itemKey(item: NavItem | NavAction) {
  return "to" in item ? item.to : item.action;
}

const settingsOpen = ref(false);
const searchOpen = ref(false);
const searchItems = computed(() =>
  computeSearchItems(props.capabilities, props.employee, whatsNew.available),
);
useKeyboardShortcut({
  combo: "Mod+K",
  description: "Search",
  // From anywhere: a focused field or an open dialog, the palette included.
  allowInInput: true,
  allowInDialog: true,
  handler: () => {
    searchOpen.value = !searchOpen.value;
  },
});

useKeyboardShortcut({
  combo: "Mod+Shift+Comma",
  description: "Settings",
  allowInInput: true,
  allowInDialog: true,
  handler: () => {
    settingsOpen.value = !settingsOpen.value;
  },
});

const route = useRoute();
const helpOpen = ref(false);
const helpItem = useTemplateRef<ComponentPublicInstance>("helpItem");

/** The panel has no trigger to return focus to, so closing it focuses the Help item. */
function focusHelpItem(event: Event) {
  event.preventDefault();
  (helpItem.value?.$el as HTMLElement | undefined)
    ?.querySelector<HTMLElement>("button, a")
    ?.focus();
}
const pageTips = computed(() => tipsForRoute(route.name, route.query));
const helpRoles = computed(() => [
  ...props.roles,
  ...Object.keys(props.capabilities),
]);

const unreadIds = (row: NotificationRow) =>
  row.entries.filter((entry) => !entry.read).map((entry) => entry.id);
const openRow = (row: NotificationRow) =>
  notifications.openNotification(row.entry, unreadIds(row));
const markRowRead = (row: NotificationRow) =>
  notifications.markAsViewed(unreadIds(row));

function runAction(action: NavAction["action"]) {
  if (action === "search") searchOpen.value = true;
  else trayOpen.value = true;
}

// `null` until toggled, so Sidebar auto-collapses on narrow screens.
function readCollapsed(): boolean | null {
  try {
    const stored = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
    return stored === null ? null : stored === "true";
  } catch {
    return null;
  }
}

const collapsed = ref(readCollapsed());
watch(collapsed, (value) => {
  if (value !== null) {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(value));
  }
});

// Mirrors Sidebar's own rule: injecting `sidebarCollapsedKey` fails in dev,
// where pre-bundled frappe-ui holds a different Symbol.
const narrowQuery = window.matchMedia("(max-width: 639.9px)");
const isNarrow = ref(narrowQuery.matches);
const onNarrowChange = (event: MediaQueryListEvent) => {
  isNarrow.value = event.matches;
};
narrowQuery.addEventListener("change", onNarrowChange);
onScopeDispose(() => narrowQuery.removeEventListener("change", onNarrowChange));
const sidebarCollapsed = computed(() => collapsed.value ?? isNarrow.value);

// Apps and Desk are outside the SPA, so the router can't take them.
const menuItems = computed(() => [
  {
    label: "Apps",
    icon: "lucide-layout-grid",
    onClick: () => window.location.assign("/apps"),
  },
  {
    label: "Switch to Desk",
    icon: "lucide-arrow-left-right",
    onClick: () => window.location.assign("/desk"),
  },
  {
    label: "Settings",
    icon: "lucide-settings",
    onClick: () => {
      settingsOpen.value = true;
    },
  },
  ...(whatsNew.available
    ? [
        {
          label: "What's new",
          icon: "lucide-sparkles",
          route: WHATS_NEW_PATH,
          // Not `slots.item`: frappe-ui remounts an as-child row on every highlight
          // change, so a pointer can't click it.
          slots: whatsNew.unseen
            ? {
                label: () => h(WhatsNewMenuLabel),
                suffix: () => h(UnreadDot, { placement: "menuItem" }),
              }
            : undefined,
        },
      ]
    : []),
  {
    label: "Toggle theme",
    icon: resolvedColorScheme.value === "dark" ? "lucide-sun" : "lucide-moon",
    onClick: () => {
      toggleColorScheme();
      rememberColorScheme(resolvedColorScheme.value);
    },
  },
  { label: "Log out", icon: "lucide-log-out", onClick: () => emit("logout") },
]);
</script>

<template>
  <Sidebar v-model:collapsed="collapsed">
    <SidebarHeader
      title="Next PMS"
      :subtitle="employeeName"
      :menu-items="menuItems"
    >
      <template #prefix>
        <span class="relative block size-full">
          <img :src="logo" alt="" class="size-full object-cover" />
          <template v-if="whatsNew.unseen">
            <UnreadDot placement="logo" />
            <span class="sr-only">New release</span>
          </template>
        </span>
      </template>
    </SidebarHeader>

    <div class="flex-1 overflow-y-auto px-2">
      <template v-for="item in topItems" :key="itemKey(item)">
        <SidebarItem
          v-if="'to' in item"
          :label="item.label"
          :icon="item.icon"
          :route="item.to"
          @mouseenter="preload(item.to)"
          @focusin="preload(item.to)"
        >
          <span class="truncate text-base leading-tighter">{{
            item.label
          }}</span>
        </SidebarItem>
        <SidebarItem
          v-else
          :label="item.label"
          :icon="item.icon"
          @click="runAction(item.action)"
        >
          <template v-if="item.action === 'notifications'" #prefix>
            <span class="relative grid place-items-center">
              <span
                :class="item.icon"
                class="size-4 text-ink-gray-6"
                aria-hidden="true"
              />
              <UnreadDot
                v-if="sidebarCollapsed && unreadCount"
                placement="icon"
              />
            </span>
          </template>
          <span class="truncate text-base leading-tighter">{{
            item.label
          }}</span>
          <template
            v-if="item.action === 'notifications' && unreadCount"
            #suffix
          >
            <Badge class="me-2" variant="subtle" :label="String(unreadCount)" />
            <span class="sr-only">unread</span>
          </template>
        </SidebarItem>
      </template>

      <AppSidebarSection
        v-for="section in sections"
        :key="section.label"
        :label="section.label"
        :items="section.items"
        :sidebar-collapsed="sidebarCollapsed"
      />
    </div>

    <div class="flex flex-col gap-2 p-2">
      <SidebarItem
        ref="helpItem"
        label="Help"
        icon="lucide-circle-help"
        :active="helpOpen"
        :aria-expanded="helpOpen"
        @click="helpOpen = !helpOpen"
      >
        <span class="truncate text-base leading-tighter">Help</span>
      </SidebarItem>
      <SidebarCollapseToggle />
    </div>
  </Sidebar>

  <GlobalSearch v-model:open="searchOpen" :items="searchItems" />
  <SettingsModal v-model:open="settingsOpen" :capabilities="capabilities" />

  <HelpPanel
    v-model:open="helpOpen"
    :page-tips="pageTips"
    :general-tips="GENERAL_TIPS"
    :roles="helpRoles"
    :class="sidebarCollapsed ? 'left-12' : 'left-60'"
    @close-auto-focus="focusHelpItem"
  />

  <NotificationTray
    v-if="hasNotifications"
    v-model:open="trayOpen"
    v-model:tab="notifications.tab.value"
    v-model:category="notifications.category.value"
    :notifications="notifications.notifications.value"
    :unread-count="unreadCount"
    :total="notifications.total.value"
    :loading="notifications.loading.value"
    :offset-class="sidebarCollapsed ? 'left-12' : 'left-60'"
    :help="NOTIFICATIONS_HELP"
    @mark-all-read="notifications.markAllAsViewed"
    @open="openRow"
    @mark-read="markRowRead"
    @toggle-read="notifications.toggleRead"
    @load-more="notifications.loadMore"
  />
</template>
