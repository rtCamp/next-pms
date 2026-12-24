<script setup lang="ts">
import { useTemplateRef } from "vue";
import { Button } from "frappe-ui";
import { useDroppable } from "@dnd-kit/vue";
import { PhaseIcon } from "@/components/PhaseIcon";
import type { ProjectPhase } from "@/composables/useProjectPhases";
import { KANBAN_COLUMN_WIDTH } from "../constants";
import type { KanbanProjectItem } from "../types";
import { useProjectFilters } from "../useProjectFilters";
import KanbanCard from "./KanbanCard.vue";

/** `CollisionPriority.Low`: cards win over the column they sit in. */
const COLUMN_COLLISION_PRIORITY = 1;

const props = defineProps<{
  phase: ProjectPhase;
  projects: KanbanProjectItem[];
}>();

defineEmits<{ addProject: [phase: string] }>();

const { isFiltered } = useProjectFilters();

const { isDropTarget } = useDroppable({
  id: () => props.phase.phase,
  type: "column",
  accept: "item",
  collisionPriority: COLUMN_COLLISION_PRIORITY,
  element: useTemplateRef("cards"),
});
</script>

<template>
  <section
    class="flex shrink-0 flex-col gap-2 self-start rounded-6 p-2"
    :class="isDropTarget ? 'bg-surface-gray-3' : 'bg-surface-gray-1'"
    :style="{ width: `${KANBAN_COLUMN_WIDTH}px` }"
    :aria-label="phase.phase"
  >
    <div class="flex h-8 items-center gap-2 pl-1.5">
      <PhaseIcon :color="phase.color" />
      <h2 class="min-w-0 truncate text-base-medium text-ink-gray-8">
        {{ phase.phase }}
      </h2>
      <span class="flex-1 text-sm text-ink-gray-5 tabular-nums">
        {{ projects.length }}
      </span>
      <Button
        variant="ghost"
        icon="lucide-plus"
        :label="`Add project in ${phase.phase}`"
        :tooltip="`Add project in ${phase.phase}`"
        @click="$emit('addProject', phase.phase)"
      />
    </div>
    <div ref="cards" class="flex min-h-24 flex-col gap-2">
      <KanbanCard
        v-for="(project, index) in projects"
        :key="project.name"
        :project="project"
        :index="index"
        :phase="phase.phase"
      />
      <div
        v-if="!projects.length"
        class="flex h-24 items-center justify-center rounded-6 border border-dashed border-outline-gray-2 px-4 text-center text-sm text-ink-gray-5"
      >
        {{ isFiltered ? "No matching projects" : "Drop a project here" }}
      </div>
    </div>
  </section>
</template>
