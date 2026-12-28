<script setup lang="ts">
import { computed } from "vue";
import { Button, Dropdown } from "frappe-ui";
import { ListCell, ListRow } from "frappe-ui/list";
import type { ProjectRepositoryConnection } from "@/pages/project-details/types";
import { formatCreatedOn } from "./overview";

const props = defineProps<{
  row: ProjectRepositoryConnection;
  /** The longest Created on date in the list, which sizes the column. */
  widestCreated: string;
  busy: boolean;
}>();
const emit = defineEmits<{ unlink: [] }>();

const created = computed(() => formatCreatedOn(props.row.creation));
const actionsLabel = computed(
  () => `Actions for ${props.row.github_repository || "repository"}`,
);

const options = [
  {
    label: "Unlink repository",
    icon: "lucide-unlink",
    theme: "red" as const,
    onClick: () => emit("unlink"),
  },
];
</script>

<template>
  <ListRow>
    <ListCell class="min-w-0 gap-2">
      <template v-if="row.github_repository">
        <span
          class="lucide-git-branch size-4 shrink-0 text-ink-gray-6"
          aria-hidden="true"
        />
        <a
          :href="`https://github.com/${row.github_repository}`"
          target="_blank"
          rel="noopener noreferrer"
          class="truncate text-base-medium leading-tighter text-ink-gray-7"
        >
          {{ row.github_repository }}
        </a>
      </template>
      <span v-else class="truncate text-base leading-tighter text-ink-gray-6">
        N/A
      </span>
    </ListCell>
    <ListCell class="justify-end">
      <span class="grid justify-items-end">
        <span
          aria-hidden="true"
          class="invisible col-start-1 row-start-1 h-0 whitespace-nowrap text-sm"
        >
          Created on
        </span>
        <span
          aria-hidden="true"
          class="invisible col-start-1 row-start-1 h-0 whitespace-nowrap text-base tabular-nums"
        >
          {{ widestCreated }}
        </span>
        <span
          class="col-start-1 row-start-1 whitespace-nowrap text-base leading-tighter text-ink-gray-6 tabular-nums"
        >
          {{ created }}
        </span>
      </span>
    </ListCell>
    <ListCell class="justify-end">
      <Button
        v-if="busy"
        variant="ghost"
        icon="lucide-ellipsis"
        :label="actionsLabel"
        loading
        disabled
      />
      <Dropdown v-else :options="options" side="bottom" align="end">
        <Button variant="ghost" icon="lucide-ellipsis" :label="actionsLabel" />
      </Dropdown>
    </ListCell>
  </ListRow>
</template>
