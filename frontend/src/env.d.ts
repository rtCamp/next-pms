interface Boot {
  sitename: string;
  socketio_port?: number;
  max_file_size?: number;
  time_zone?: { system?: string | null; user?: string | null };
  user?: {
    name: string;
    roles?: string[];
    /** Doctypes the user may create, e.g. `"Leave Application"`. */
    can_create?: string[];
  };
  currencies?: string[];
  /** The user's capabilities and their scopes. */
  capabilities?: import("./session/capabilities").Capabilities;
  /** The user's Desk theme: `Light`, `Dark` or `Automatic`. */
  desk_theme?: string;
  sysdefaults?: { currency?: string };
  /** Server-side filters to add to lookups; `project` limits a contractor to their projects. */
  global_filters?: { project?: unknown[][] };
  /** Timesheet Settings' "Allow Weekend Entries": allocations may book Saturdays and Sundays. */
  allow_weekend_entries?: boolean;
  /** The projects that are, or were, AI staffing's shared one, holding deals' allocations until they're approved. */
  ai_staffing_shared_projects?: string[];
  /** Whether the user's Google Calendar is connected. */
  is_calendar_setup?: boolean;
  /** Whether the rtcamp app is installed; shows a project's RAG stats tab. */
  show_rag_trigger_page?: boolean;
  /** Whether the ToDo doctype has the rtcamp title, start and end fields. */
  has_todo_custom_fields?: boolean;
  /** Whether Comment has frappe_comment_xt's reply link; feedback comments offer Reply only then. */
  has_comment_replies?: boolean;
  /** The ToDo doctype's status options, in order, e.g. `["Open", "Backlog", "Closed"]`. */
  todo_status_options?: string[];
  /** Whether the GitHub Repository doctype exists; shows a project's repository connections. */
  has_repository_connections?: boolean;
  /**
   * Which Project fields from other apps exist on this site, by fieldname, e.g.
   * `{ custom_source: true }`. Read it through `hasProjectField()`.
   */
  optional_project_fields?: Record<string, boolean>;
  /** Whether release notes are cached, so the What's new entry points show. */
  whats_new_available?: boolean;
  /** Whether a release is newer than the last one the user saw: shows the unread dots. */
  whats_new_unseen?: boolean;
  /** The newest release the user saw on the What's new page, e.g. `"2.14.0"`. */
  whats_new_last_seen?: string | null;
  [key: string]: unknown;
}

interface Window {
  /**
   * Boot data. A production build gets it from `next_pms/www/next-pms/index.py`;
   * on the dev server `loadBoot()` fetches it before the app mounts.
   */
  boot?: Boot;
  csrf_token?: string;
}
