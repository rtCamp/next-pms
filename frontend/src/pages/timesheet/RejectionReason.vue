<script setup lang="ts">
defineProps<{ reason: string }>();
</script>

<template>
  <!-- frappe-ui's Alert keeps its container and text grey whatever the theme. -->
  <div
    role="alert"
    class="flex flex-col gap-2 rounded-5 border border-outline-red-3 p-2"
  >
    <p class="text-xs-semibold text-ink-red-7">Rejection reason</p>
    <p class="text-p-xs text-ink-red-6">{{ reason }}</p>
  </div>
</template>
