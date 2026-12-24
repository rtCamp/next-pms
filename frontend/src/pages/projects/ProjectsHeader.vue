<script setup lang="ts">
import { Breadcrumbs, Button, PageHeaderBase } from "frappe-ui";

defineEmits<{ addProject: [] }>();
</script>

<template>
  <PageHeaderBase class="z-10 border-b border-outline-gray-1 bg-surface-base">
    <div
      class="flex min-h-14 flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5"
    >
      <slot name="breadcrumbs">
        <Breadcrumbs :items="[{ label: 'Projects' }]" />
      </slot>
      <Button
        variant="solid"
        label="Add project"
        icon-left="lucide-plus"
        @click="$emit('addProject')"
      />
    </div>
  </PageHeaderBase>
</template>
