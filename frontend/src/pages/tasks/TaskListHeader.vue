<script setup lang="ts">
import { Breadcrumbs, Button, PageHeader } from "frappe-ui";

defineEmits<{ addTask: [] }>();
</script>

<template>
  <PageHeader>
    <Breadcrumbs :items="[{ label: 'Tasks' }]" />
    <Button
      variant="solid"
      label="Add Task"
      icon-left="lucide-plus"
      @click="$emit('addTask')"
    />
  </PageHeader>
</template>
