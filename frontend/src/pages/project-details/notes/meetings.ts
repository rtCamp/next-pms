import type { Meeting, NoteFilters } from "./types";

/**
 * The meetings the Notes tab's search keeps. Picking an author hides them all: it picks
 * among the notes' authors.
 */
export function filterMeetings(
  meetings: Meeting[],
  filters: NoteFilters,
): Meeting[] {
  if (filters.author) return [];
  const title = filters.title.trim().toLowerCase();
  const description = filters.description.trim().toLowerCase();
  return meetings.filter(
    (meeting) =>
      meeting.title.toLowerCase().includes(title) &&
      unescapeMarkdown(meeting.markdown).toLowerCase().includes(description),
  );
}

/** Markdown without its backslash escapes, so a search matches the text as shown. */
function unescapeMarkdown(markdown: string): string {
  return markdown.replace(/\\([^a-z0-9\s])/gi, "$1");
}
