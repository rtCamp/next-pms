<script setup lang="ts" generic="T">
/**
 * Holds a field in one grid cell with an invisible copy of it per value, so the
 * field is as wide as its widest value and keeps that width as the value changes.
 * Give the field in the default slot `w-full`. Inputs in the copies size to their
 * text, since an input's own width ignores its value.
 */
import type { WidestOptionProps } from "./types";

defineProps<WidestOptionProps<T>>();

defineSlots<{
  default(): unknown;
  sizer(props: { value: T }): unknown;
}>();
</script>

<template>
  <div class="grid shrink-0">
    <!-- Adds no width of its own, so only the copies size the column. -->
    <div class="col-start-1 row-start-1 w-0 min-w-full">
      <slot />
    </div>
    <div
      v-for="(value, index) in values"
      :key="index"
      class="invisible col-start-1 row-start-1 h-0 overflow-hidden [&_input]:[field-sizing:content]"
      aria-hidden="true"
      inert
    >
      <slot name="sizer" :value="value" />
    </div>
  </div>
</template>
