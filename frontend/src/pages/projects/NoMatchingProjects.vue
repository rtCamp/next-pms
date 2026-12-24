<script setup lang="ts">
import { Button } from "frappe-ui";
import { useProjectFilters } from "./useProjectFilters";

const { clearFilters } = useProjectFilters();
</script>

<template>
  <div class="flex flex-col items-center gap-3 px-5 py-16 text-center">
    <span class="lucide-search-x size-6 text-ink-gray-5" aria-hidden="true" />
    <div class="space-y-1">
      <p class="text-base-medium text-ink-gray-8">
        No projects match these filters
      </p>
      <p class="text-p-sm text-ink-gray-6">
        Try another search, or clear the filters to see every project.
      </p>
    </div>
    <Button label="Clear filters" @click="clearFilters" />
  </div>
</template>
