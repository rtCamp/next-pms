<script setup lang="ts">
import { shallowRef, useTemplateRef } from "vue";
import { Skeleton } from "frappe-ui";
import { ListCell, ListRow } from "frappe-ui/list";
import { useInfiniteScroll } from "@/composables/useInfiniteScroll";
import type { LoadMoreRowProps } from "./types";

const props = withDefaults(defineProps<LoadMoreRowProps>(), {
  loading: false,
  hasMore: false,
  empty: false,
  emptyText: "No timesheet for this week",
  count: 1,
});

const emit = defineEmits<{
  /** The placeholder row came into view while more rows can load. */
  loadMore: [];
}>();

useInfiniteScroll({
  root: shallowRef(null),
  sentinel: useTemplateRef<HTMLElement>("placeholder"),
  // The rows live in the parent; a request ending is when a page may have arrived.
  count: () => Number(props.loading),
  canLoad: () => !props.loading && props.hasMore,
  load: () => emit("loadMore"),
});
</script>

<template>
  <ListRow v-if="loading || hasMore">
    <ListCell class="col-span-full">
      <div
        ref="placeholder"
        class="flex w-full flex-col gap-px"
        role="status"
        aria-label="Loading more"
      >
        <Skeleton
          v-for="index in count"
          :key="index"
          class="h-11 w-full shrink-0 rounded-none"
        />
      </div>
    </ListCell>
  </ListRow>
  <ListRow v-else-if="empty" class="border-b border-outline-gray-1">
    <ListCell class="col-span-full h-11 justify-center">
      <p class="text-center text-base text-ink-gray-5">{{ emptyText }}</p>
    </ListCell>
  </ListRow>
</template>
