<script setup lang="ts">
import { computed, ref, useId, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { SidebarItem } from "frappe-ui";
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
watch(
  () => route.path,
  () => {
    if (hasActiveItem.value) closed.value = false;
  },
);

const headingId = useId();
const bodyId = useId();
</script>

<template>
  <div class="mt-2 flex flex-col">
    <div class="relative flex items-center gap-1 px-2 py-1.5">
      <h3
        v-if="!sidebarCollapsed"
        :id="headingId"
        class="h-4 text-sm leading-tighter text-ink-gray-5"
      >
        <button
          type="button"
          class="flex items-center gap-1 rounded-4 focus-visible:ring-0 focus-visible:focus-ring"
          :aria-expanded="!closed"
          :aria-controls="bodyId"
          @click="closed = !closed"
        >
          {{ label }}
          <span
            aria-hidden="true"
            class="lucide-chevron-right size-4 transition-transform duration-300 ease-in-out"
            :class="{ 'rotate-90': !closed }"
          />
        </button>
      </h3>
      <div v-else aria-hidden="true" class="flex h-4 w-full items-center">
        <hr class="w-full border-t border-outline-gray-2" />
      </div>
    </div>
    <!-- The same slide as stock SidebarSection. -->
    <Transition
      enter-active-class="duration-300 ease-in"
      leave-active-class="duration-300 ease-[cubic-bezier(0,1,0.5,1)]"
      enter-from-class="max-h-0 overflow-hidden"
      enter-to-class="max-h-[200px] overflow-hidden"
      leave-from-class="max-h-[200px] overflow-hidden"
      leave-to-class="max-h-0 overflow-hidden"
    >
      <div
        v-show="sidebarCollapsed || !closed"
        :id="bodyId"
        role="group"
        :aria-labelledby="sidebarCollapsed ? undefined : headingId"
        :aria-label="sidebarCollapsed ? label : undefined"
        class="flex flex-col gap-0.5"
      >
        <SidebarItem
          v-for="item in items"
          :key="item.to"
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
      </div>
    </Transition>
  </div>
</template>
