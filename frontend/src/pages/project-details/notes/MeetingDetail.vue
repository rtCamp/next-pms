<script setup lang="ts">
import { Button } from "frappe-ui";
import { RichText } from "@/components/RichText";
import { formatProjectDate } from "@/utils/date";
import MeetingActions from "./MeetingActions.vue";
import type { Meeting } from "./types";

defineProps<{ meeting: Meeting }>();
defineEmits<{ close: [] }>();
</script>

<template>
  <div class="w-full">
    <div class="flex items-center justify-between gap-8">
      <div class="flex min-w-0 items-center gap-2">
        <Button
          variant="ghost"
          icon="lucide-arrow-left"
          label="Back to notes"
          @click="$emit('close')"
        />
        <span
          class="lucide-video size-4 shrink-0 text-ink-gray-5"
          aria-hidden="true"
        />
        <span class="text-base-medium text-ink-gray-7">Meeting</span>
        <span class="shrink-0 text-ink-gray-5" aria-hidden="true">·</span>
        <span class="shrink-0 text-base text-ink-gray-5">
          {{ formatProjectDate(meeting.date) }}
        </span>
      </div>
      <MeetingActions :meeting="meeting" />
    </div>
    <div class="flex flex-col gap-1.5 pt-3">
      <h1 class="text-4xl-semibold leading-tight text-ink-gray-7">
        {{ meeting.title }}
      </h1>
      <RichText
        :content="meeting.markdown"
        format="markdown"
        kit="richText"
        class="prose-sm text-ink-gray-6 prose-headings:text-ink-gray-7"
      />
    </div>
  </div>
</template>
