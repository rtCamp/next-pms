<script setup lang="ts">
import { Button } from "frappe-ui";

defineProps<{
  /** Accessible name, e.g. "Toggle This Week". */
  label: string;
}>();

const collapsed = defineModel<boolean>("collapsed", { required: true });
</script>

<template>
  <Button
    variant="ghost"
    size="sm"
    :icon="collapsed ? 'lucide-chevron-right' : 'lucide-chevron-down'"
    :label="label"
    :aria-expanded="!collapsed"
    @click="collapsed = !collapsed"
  />
</template>
