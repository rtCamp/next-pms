<script setup lang="ts">
import { Breadcrumbs, Button, PageHeader } from "frappe-ui";

defineEmits<{ addProject: [] }>();
</script>

<template>
  <PageHeader>
    <slot name="breadcrumbs">
      <Breadcrumbs :items="[{ label: 'Projects' }]" />
    </slot>
    <Button
      variant="solid"
      label="Add project"
      icon-left="lucide-plus"
      @click="$emit('addProject')"
    />
  </PageHeader>
</template>
