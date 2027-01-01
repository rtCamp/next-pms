<script setup lang="ts">
import { computed } from "vue";
import { Button, Tooltip } from "frappe-ui";
import { useProjectViews } from "./useProjectViews";

const props = defineProps<{
  /** The divider before the Filter button shows only in List view. */
  divider?: boolean;
}>();

const views = useProjectViews();

const canManage = computed(() =>
  views.activeView ? views.canManageView(views.activeView) : false,
);
</script>

<template>
  <template v-if="views.isDirty">
    <template v-if="views.isSavedView && views.activeView">
      <Button variant="ghost" label="Cancel" @click="views.revertView()" />
      <Button
        v-if="canManage"
        variant="subtle"
        label="Save changes"
        @click="views.editView(views.activeView, views.currentLayout)"
      />
      <!-- The server lets only the owner or the Administrator update a public view. -->
      <Tooltip v-else text="Only the view's owner can update it">
        <span tabindex="0" class="inline-flex rounded-4">
          <Button variant="subtle" label="Update view" disabled />
        </span>
      </Tooltip>
    </template>
    <Button
      v-else
      variant="subtle"
      label="Create view"
      @click="views.createView()"
    />
    <div
      v-if="props.divider"
      aria-hidden="true"
      class="h-6 shrink-0 self-center border-l border-outline-gray-2"
    />
  </template>
</template>
