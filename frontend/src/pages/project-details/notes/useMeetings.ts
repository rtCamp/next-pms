import { computed } from "vue";
import { useRoute } from "vue-router";
import { useCall } from "frappe-ui";
import { useDoctypeListUpdates } from "@/composables/useDoctypeListUpdates";
import { useQueryPatch } from "@/composables/useQueryPatch";
import { useProjectDetails } from "@/pages/project-details/useProjectDetails";
import { isAbortError } from "@/utils/errors";
import { queryString } from "@/utils/query";
import { GET_MEETINGS_URL, MEETING_DOCTYPE, MEETING_PARAM } from "./constants";
import { filterMeetings } from "./meetings";
import type { Meeting, NoteFilters } from "./types";

/**
 * The project's meetings from rtMinutes, when that app is installed, and the open one
 * (`?meeting=`). They're read-only here and edited in Desk; the list is read again when a
 * meeting changes.
 */
export function useMeetings(filters: () => NoteFilters) {
  const route = useRoute();
  const patchQuery = useQueryPatch();
  const { projectId } = useProjectDetails();
  const installed = window.boot?.has_meetings ?? false;

  const list = useCall<Meeting[], Record<string, unknown>>({
    url: GET_MEETINGS_URL,
    params: () => ({ doctype: "Project", name: projectId.value }),
    immediate: installed,
    refetch: installed,
  });

  if (installed) useDoctypeListUpdates(MEETING_DOCTYPE, () => list.reload());

  const meetingId = computed(() =>
    installed ? queryString(route.query[MEETING_PARAM]) : "",
  );

  return {
    meetings: computed(() => filterMeetings(list.data ?? [], filters())),
    /** The first load is still running. */
    meetingsLoading: computed(() => list.loading && !list.data),
    meetingsError: computed(() =>
      list.error && !isAbortError(list.error) ? list.error : null,
    ),
    reloadMeetings: () => list.reload(),
    /** The meeting open in the detail view, or `""`. */
    meetingId,
    openMeeting: computed(
      () => list.data?.find((item) => item.name === meetingId.value) ?? null,
    ),
    showMeeting: (name: string) =>
      patchQuery({ [MEETING_PARAM]: name }, { push: true }),
    closeMeeting: () => patchQuery({ [MEETING_PARAM]: null }, { push: true }),
  };
}
