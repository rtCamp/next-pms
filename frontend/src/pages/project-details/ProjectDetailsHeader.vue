<script setup lang="ts">
import { computed } from "vue";
import { Breadcrumbs, PageHeader } from "frappe-ui";
import { useProjectDetails } from "./useProjectDetails";

const { projectId, doc } = useProjectDetails();

const items = computed(() => [
  { label: "Projects", route: "/projects" },
  {
    label: doc.value?.project_name || projectId.value,
    route: `/projects/${encodeURIComponent(projectId.value)}`,
    isProject: true,
  },
]);
</script>

<template>
  <PageHeader>
    <nav aria-label="Breadcrumb" class="flex min-w-0 items-center">
      <Breadcrumbs :items="items">
        <template #prefix="{ item }">
          <span
            v-if="item.isProject"
            class="lucide-folder mr-1 size-4"
            aria-hidden="true"
          />
        </template>
      </Breadcrumbs>
    </nav>
  </PageHeader>
</template>
