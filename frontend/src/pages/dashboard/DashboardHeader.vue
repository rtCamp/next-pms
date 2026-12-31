<script setup lang="ts">
import { Breadcrumbs, PageHeader } from "frappe-ui";

defineProps<{ title: string }>();
</script>

<template>
  <PageHeader>
    <Breadcrumbs :items="[{ label: 'Dashboard' }, { label: title }]" />
  </PageHeader>
</template>
