<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { SidebarItem, SidebarSection } from "frappe-ui";
import type { NavItem } from "./sidebarSections";
import { usePreloadRoute } from "./usePreloadRoute";

const props = defineProps<{
  label: string;
  items: NavItem[];
  sidebarCollapsed: boolean;
}>();

const route = useRoute();
const router = useRouter();
const preload = usePreloadRoute();
// SidebarItem marks the active item by route name; open the section holding it.
const hasActiveItem = computed(() =>
  props.items.some((item) => {
    const name = router.resolve(item.to).name;
    return name !== undefined && name === route.name;
  }),
);

const closed = ref(!hasActiveItem.value);
const sectionCollapsed = computed({
  get: () => !props.sidebarCollapsed && closed.value,
  set: (value) => (closed.value = value),
});
watch(
  () => route.path,
  () => {
    if (hasActiveItem.value) closed.value = false;
  },
);
</script>

<template>
  <SidebarSection
    :label="sidebarCollapsed ? undefined : label"
    collapsible
    v-model:collapsed="sectionCollapsed"
  >
    <div
      v-if="sidebarCollapsed"
      aria-hidden="true"
      class="flex h-7 items-center px-2"
    >
      <hr class="w-full border-t border-outline-gray-2" />
    </div>
    <SidebarItem
      v-for="item in items"
      :key="item.to"
      :label="item.label"
      :icon="item.icon"
      :route="item.to"
      @mouseenter="preload(item.to)"
      @focusin="preload(item.to)"
    >
      <span class="truncate text-base leading-tighter">{{ item.label }}</span>
    </SidebarItem>
  </SidebarSection>
</template>
