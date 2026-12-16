<script setup lang="ts">
import { computed } from "vue";
import { RichText } from "@/components/RichText";
import { formatProjectDate } from "@/utils/date";
import { MEETING_PREVIEW_LENGTH } from "./constants";
import MeetingActions from "./MeetingActions.vue";
import type { Meeting } from "./types";

const props = defineProps<{ meeting: Meeting }>();
defineEmits<{ open: [] }>();

const preview = computed(() =>
  props.meeting.markdown.slice(0, MEETING_PREVIEW_LENGTH),
);
</script>

<template>
  <!-- eslint-disable better-tailwindcss/no-restricted-classes -- the same card as NoteCard -->
  <div
    class="relative flex h-64 min-w-66 max-w-[526px] flex-1 flex-col overflow-clip rounded-6 border border-outline-gray-2 bg-surface-base shadow-xl has-[h3>button:focus-visible]:ring-2 has-[h3>button:focus-visible]:ring-[--ink-gray-4]"
  >
    <!-- eslint-enable better-tailwindcss/no-restricted-classes -->
    <div class="flex items-center justify-between gap-2 px-3.5 pt-3.5">
      <h3 class="min-w-0 flex-1 text-lg-medium text-ink-gray-8">
        <button
          type="button"
          class="block w-full truncate text-left after:absolute after:inset-0 after:z-10 focus-visible:outline-none"
          @click="$emit('open')"
        >
          {{ meeting.title }}
        </button>
      </h3>
      <MeetingActions :meeting="meeting" class="relative z-20" />
    </div>
    <div class="relative flex-1 overflow-hidden">
      <RichText
        :content="preview"
        format="markdown"
        kit="richText"
        class="prose-sm px-3.5 leading-normal text-ink-gray-5"
      />
      <span
        class="pointer-events-none absolute bottom-0 left-0 z-10 block h-12 w-full bg-gradient-to-t from-surface-base to-transparent"
      />
    </div>
    <div class="flex items-center gap-2 px-3.5 pb-3.5 pt-3 text-ink-gray-5">
      <span class="lucide-video size-4 shrink-0" aria-hidden="true" />
      <span class="flex-1 truncate text-sm">Meeting</span>
      <span class="shrink-0 text-base">
        {{ formatProjectDate(meeting.date) }}
      </span>
    </div>
  </div>
</template>
