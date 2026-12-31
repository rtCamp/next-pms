<script setup lang="ts">
import { computed } from "vue";
import { Button, PageHeader } from "frappe-ui";
import { useUnsavedChanges } from "@/composables/useUnsavedChanges";
import { useSession } from "@/session";
import AllocationsBreadcrumbs from "./AllocationsBreadcrumbs.vue";
import { useAllocationDialogs } from "./useAllocationDialogs";

const session = useSession();
const unsaved = useUnsavedChanges();
const dialogs = useAllocationDialogs();

const canManageAllocations = computed(() => session.can("manage_allocations"));

function addAllocation() {
  unsaved.requestGuardedAction(() => dialogs.openAdd());
}
</script>

<template>
  <PageHeader>
    <AllocationsBreadcrumbs />
    <Button
      v-if="canManageAllocations"
      variant="solid"
      label="Add allocation"
      icon-left="lucide-plus"
      @click="addAllocation"
    />
  </PageHeader>
</template>
