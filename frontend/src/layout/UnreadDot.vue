<script setup lang="ts">
import { cva } from "class-variance-authority";

defineProps<{ placement: "logo" | "menuItem" | "icon" }>();

const dot = cva("shrink-0 rounded-full bg-surface-blue-7", {
  variants: {
    placement: {
      logo: "absolute right-1 top-1 size-[9px] ring-2 ring-[var(--surface-sidebar)]",
      menuItem: "size-[7px]",
      icon: "absolute -right-1 -top-1 size-1.5 ring-1 ring-[var(--surface-sidebar)]",
    },
  },
});
</script>

<template>
  <span aria-hidden="true" :class="dot({ placement })" />
</template>
