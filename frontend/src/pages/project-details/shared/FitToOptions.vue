<script setup lang="ts" generic="Value">
/**
 * As wide as its field with the widest of `values` picked: invisible copies of
 * the field, one per value, share a grid cell with the real one.
 */
defineProps<{ values: readonly Value[] }>();

defineSlots<{
  /** The field: `w-full` when `sizer` is false, showing `value` when true. */
  default: (props: { sizer: boolean; value?: Value }) => unknown;
}>();
</script>

<template>
  <div class="grid shrink-0">
    <div
      v-for="(value, index) in values"
      :key="index"
      class="invisible col-start-1 row-start-1 h-0 overflow-hidden"
      aria-hidden="true"
      inert
    >
      <slot :sizer="true" :value="value" />
    </div>
    <!-- Zero-width contribution, so only the copies size the cell. -->
    <div class="col-start-1 row-start-1 w-0 min-w-full">
      <slot :sizer="false" />
    </div>
  </div>
</template>
