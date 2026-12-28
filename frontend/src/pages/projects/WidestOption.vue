<script setup lang="ts" generic="T">
/**
 * Holds a field in one grid cell with an invisible copy of it per value, so the
 * field is as wide as its widest value and keeps that width as the value changes.
 * Give the field in the default slot `w-full`.
 */
defineProps<{ values: T[] }>();

defineSlots<{
  default(): unknown;
  sizer(props: { value: T }): unknown;
}>();
</script>

<template>
  <div class="grid shrink-0">
    <div class="col-start-1 row-start-1 min-w-0">
      <slot />
    </div>
    <div
      v-for="(value, index) in values"
      :key="index"
      class="invisible col-start-1 row-start-1 h-0 overflow-hidden"
      aria-hidden="true"
      inert
    >
      <slot name="sizer" :value="value" />
    </div>
  </div>
</template>
