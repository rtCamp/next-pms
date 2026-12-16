<script setup lang="ts">
import { Spinner } from "frappe-ui";
import LoadError from "@/pages/project-details/LoadError.vue";
import MeetingCard from "./MeetingCard.vue";
import MeetingDetail from "./MeetingDetail.vue";
import NoteCard from "./NoteCard.vue";
import NoteDetail from "./NoteDetail.vue";
import NotesHeader from "./NotesHeader.vue";
import { useMeetings } from "./useMeetings";
import { provideNotes } from "./useNotes";

const {
  notes,
  noteId,
  loading,
  loadError,
  refresh,
  titleInput,
  descriptionInput,
  author,
} = provideNotes();

const {
  meetings,
  meetingsLoading,
  meetingsError,
  reloadMeetings,
  meetingId,
  openMeeting,
  showMeeting,
  closeMeeting,
} = useMeetings(() => ({
  title: titleInput.value,
  description: descriptionInput.value,
  author: author.value,
}));
</script>

<template>
  <NoteDetail v-if="noteId" :key="noteId" />
  <MeetingDetail
    v-else-if="openMeeting"
    :key="openMeeting.name"
    :meeting="openMeeting"
    @close="closeMeeting()"
  />
  <div
    v-else-if="meetingId && meetingsLoading"
    class="flex justify-center py-10"
  >
    <Spinner class="size-5" />
  </div>
  <p
    v-else-if="meetingId && !meetingsError"
    class="py-10 text-center text-sm text-ink-gray-4"
  >
    Meeting not found
  </p>
  <div v-else class="flex flex-col gap-3.5">
    <NotesHeader />
    <LoadError
      v-if="loadError"
      title="Couldn't load the notes"
      :error="loadError"
      @retry="refresh()"
    />
    <div
      v-else
      class="relative min-h-40"
      :class="loading && 'opacity-50 transition-opacity duration-150'"
    >
      <p
        v-if="
          !loading &&
          !notes.length &&
          !meetings.length &&
          !meetingsLoading &&
          !meetingsError
        "
        class="py-10 text-center text-sm text-ink-gray-4"
      >
        No notes found
      </p>
      <div
        v-else-if="notes.length || meetings.length"
        class="flex flex-wrap gap-5"
      >
        <NoteCard v-for="note in notes" :key="note.name" :note="note" />
        <MeetingCard
          v-for="meeting in meetings"
          :key="meeting.name"
          :meeting="meeting"
          @open="showMeeting(meeting.name)"
        />
      </div>
      <div
        v-if="loading"
        class="absolute inset-0 z-10 flex cursor-wait items-center justify-center"
      >
        <Spinner class="size-5" />
      </div>
    </div>
    <LoadError
      v-if="meetingsError"
      title="Couldn't load the meetings"
      :error="meetingsError"
      @retry="reloadMeetings()"
    />
  </div>
</template>
