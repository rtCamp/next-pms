<script setup lang="ts">
import { computed, useId } from "vue";
import { Badge, dayjs } from "frappe-ui";
import { Accordion } from "frappe-ui/experimental";
import type { Release } from "./types";

const props = defineProps<{ release: Release; isLatest: boolean }>();

const versionId = useId();
const items = computed(() => [
  { value: props.release.version, title: `v${props.release.version}` },
]);
const date = computed(() =>
  dayjs(props.release.date, "YYYY-MM-DD").format("D MMM YYYY"),
);
</script>

<template>
  <section
    :aria-labelledby="versionId"
    class="overflow-hidden rounded-6 border border-outline-gray-1 bg-surface-base"
  >
    <!-- The 1.0 Accordion pads its trigger and panel px-2 with no class hook; the design puts the text 16px in. -->
    <div class="px-2">
      <Accordion
        :items="items"
        heading-tag="h2"
        :default-value="isLatest ? release.version : undefined"
      >
        <template #item-label="{ item }">
          <span :id="versionId" class="text-2xl-semibold text-ink-gray-8">
            {{ item.title }}
          </span>
        </template>
        <template #item-suffix>
          <span class="flex shrink-0 items-center gap-2.5">
            <Badge
              v-if="isLatest"
              theme="blue"
              variant="subtle"
              size="sm"
              label="Latest"
            />
            <span class="text-sm tabular-nums text-ink-gray-5">{{ date }}</span>
          </span>
        </template>
        <template #item-content>
          <!-- eslint-disable vue/no-v-html, better-tailwindcss/no-unknown-classes -- the server sanitizes the HTML (nh3); `.release-notes` styles it below -->
          <div
            class="release-notes border-t border-outline-gray-1 pt-4"
            v-html="release.html"
          />
          <!-- eslint-enable vue/no-v-html, better-tailwindcss/no-unknown-classes -->
        </template>
      </Accordion>
    </div>
  </section>
</template>

<style scoped>
.release-notes {
  @apply break-words text-p-base text-ink-gray-7;
}
.release-notes > :deep(:first-child) {
  @apply mt-0 border-t-0 pt-0;
}
.release-notes > :deep(:last-child) {
  @apply mb-0;
}
.release-notes :deep(h3) {
  @apply mb-2 mt-5 border-t border-outline-gray-1 pt-4 text-lg font-semibold text-ink-gray-8;
}
.release-notes :deep(h4) {
  @apply mb-1 mt-4 text-md font-medium text-ink-gray-8;
}
.release-notes :deep(:is(h5, h6)) {
  @apply mb-1 mt-3 text-base font-semibold text-ink-gray-8;
}
.release-notes :deep(p) {
  @apply my-2;
}
.release-notes :deep(:is(ul, ol)) {
  @apply my-2 pl-5;
}
.release-notes :deep(ul) {
  @apply list-disc;
}
.release-notes :deep(ol) {
  @apply list-decimal;
}
.release-notes :deep(li) {
  @apply my-1 pl-0.5;
}
.release-notes :deep(li > p) {
  @apply my-0;
}
.release-notes :deep(:is(ul, ol) :is(ul, ol)) {
  @apply my-1;
}
.release-notes :deep(ul ul) {
  @apply list-[circle];
}
.release-notes :deep(li::marker) {
  @apply text-ink-gray-4;
}
.release-notes :deep(strong) {
  @apply font-semibold text-ink-gray-8;
}
.release-notes :deep(a) {
  @apply text-ink-gray-8 underline underline-offset-2;
  text-decoration-color: var(--outline-gray-3);
}
.release-notes :deep(a:hover) {
  @apply decoration-current;
}
.release-notes :deep(code) {
  @apply rounded-4 bg-surface-gray-2 px-1 py-0.5 font-mono text-sm;
}
.release-notes :deep(pre) {
  @apply my-3 overflow-x-auto rounded-4 bg-surface-gray-2 p-3;
}
.release-notes :deep(pre code) {
  @apply bg-transparent p-0;
}
.release-notes :deep(img) {
  @apply my-3 h-auto max-w-full rounded-4;
}
.release-notes :deep(blockquote) {
  @apply my-3 border-l-2 border-outline-gray-2 pl-3 text-ink-gray-6;
}
.release-notes :deep(hr) {
  @apply my-5 border-outline-gray-1;
}
.release-notes :deep(table) {
  @apply my-3 block max-w-full overflow-x-auto text-sm;
}
.release-notes :deep(:is(th, td)) {
  @apply border border-outline-gray-1 px-2 py-1 text-left;
}
</style>
