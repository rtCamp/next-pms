<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import { Avatar, Tooltip } from "frappe-ui";
import { formatProjectDate } from "@/utils/date";
import RagDot from "../cells/RagDot.vue";
import { CLICK_DRAG_THRESHOLD_PX } from "../constants";
import { KANBAN_CARD_TOOLTIP, PROJECT_HEALTH_TOOLTIP } from "../help";
import type { KanbanProjectItem, RagStatus } from "../types";

const props = defineProps<{ project: KanbanProjectItem }>();

const router = useRouter();

const dateRange = computed(() =>
  [props.project.start_date, props.project.end_date]
    .filter((date): date is string => Boolean(date))
    .map(formatProjectDate)
    .join(" – "),
);

const healthTooltip = computed(
  () =>
    PROJECT_HEALTH_TOOLTIP[
      props.project.rag_status?.toLowerCase() as RagStatus
    ] as string | undefined,
);

const people = computed(() => [
  {
    icon: "lucide-headset",
    tooltip: KANBAN_CARD_TOOLTIP.projectManager,
    person: props.project.project_manager,
    empty: "N/A",
  },
  {
    icon: "lucide-code",
    tooltip: KANBAN_CARD_TOOLTIP.leadEngineer,
    person: props.project.engineering_manager,
    empty: "Not assigned",
  },
]);

function open() {
  router.push(`/projects/${encodeURIComponent(props.project.name)}`);
}

// A press that ends where it started is a click; one that moved was a drag.
let pressStart: { x: number; y: number } | null = null;
function onPointerDown(event: PointerEvent) {
  pressStart = { x: event.clientX, y: event.clientY };
}
function onPointerUp(event: PointerEvent) {
  const start = pressStart;
  pressStart = null;
  if (!start) return;
  const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
  if (moved <= CLICK_DRAG_THRESHOLD_PX) open();
}
</script>

<template>
  <div
    role="link"
    tabindex="0"
    :aria-label="project.project_name"
    class="flex w-full cursor-pointer flex-col gap-2.5 rounded-8 border border-outline-elevation-2 bg-surface-base pb-3 shadow-sm hover:bg-surface-gray-2 focus:outline-none focus-visible:ring focus-visible:ring-outline-gray-3"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
    @keydown.enter.prevent="open"
    @keydown.space.prevent="open"
  >
    <div
      class="flex w-full items-center gap-2 rounded-t-8 border-b border-outline-gray-1 px-3.5 py-3"
    >
      <Tooltip v-if="healthTooltip" :text="healthTooltip">
        <RagDot :status="project.rag_status" />
      </Tooltip>
      <span
        class="min-w-0 flex-1 truncate text-base-medium leading-tighter text-ink-gray-7"
        >{{ project.project_name }}</span
      >
    </div>
    <div
      class="flex w-full flex-col gap-3.5 px-4 text-base leading-tighter text-ink-gray-6"
    >
      <Tooltip :text="KANBAN_CARD_TOOLTIP.dates">
        <div class="flex w-full items-center gap-2">
          <span class="lucide-calendar size-4 shrink-0" aria-hidden="true" />
          <span class="sr-only">{{ KANBAN_CARD_TOOLTIP.dates }}:</span>
          <span class="truncate">{{ dateRange || "N/A" }}</span>
        </div>
      </Tooltip>
      <Tooltip v-for="row in people" :key="row.icon" :text="row.tooltip">
        <div class="flex w-full items-center gap-2">
          <span class="size-4 shrink-0" :class="row.icon" aria-hidden="true" />
          <span class="sr-only">{{ row.tooltip }}:</span>
          <template v-if="row.person">
            <Avatar
              size="xs"
              shape="circle"
              :image="row.person.image ?? undefined"
              :label="row.person.full_name"
            />
            <span class="truncate">{{ row.person.full_name }}</span>
          </template>
          <span v-else class="truncate">{{ row.empty }}</span>
        </div>
      </Tooltip>
      <Tooltip :text="KANBAN_CARD_TOOLTIP.billingType">
        <div class="flex w-full items-center gap-2">
          <span class="lucide-layout-grid size-4 shrink-0" aria-hidden="true" />
          <span class="sr-only">{{ KANBAN_CARD_TOOLTIP.billingType }}:</span>
          <span class="truncate">{{ project.billing_type ?? "N/A" }}</span>
        </div>
      </Tooltip>
    </div>
  </div>
</template>
