import type { FieldHelp } from "@/components/InfoHoverCard";

/** The kinds of notification the category filter offers. */
export type NotificationCategory =
  | "mentions"
  | "timesheets"
  | "leave"
  | "risks"
  | "projects"
  | "feedback"
  | "growth"
  | "reports";

/** The tray's tabs: every notification, or only unread ones. */
export type NotificationTab = "all" | "unread";

/** Who sent a notification, for its avatar. */
export interface NotificationSender {
  /** Full name, else the user's email. */
  name: string;
  image?: string;
}

export interface NotificationEntry {
  /** Unique id, used as the list key. */
  id: string;
  /** Picks the icon and the filter it falls under; unset for kinds the filter doesn't name. */
  category?: NotificationCategory;
  /** First line. */
  title?: string;
  /** Body text. */
  text: string;
  /** When it was created, as an ISO date-time; picks its day group and time label. */
  createdAt: string;
  read?: boolean;
  /** Link target. The item renders as a link when set, else as a button. */
  href?: string;
  /** The link goes to Desk rather than an app page. */
  opensInDesk?: boolean;
  /** The person behind it; system notifications (scheduled jobs) have none and show an icon. */
  sender?: NotificationSender;
  /** Entries on one thread (the same linked document) and category in one day group collapse into one row. */
  threadKey?: string;
}

/** One row of the tray: an entry, with the repeats on its thread in the same day group. */
export interface NotificationRow {
  /** The newest entry, which the row shows. */
  entry: NotificationEntry;
  /** Every entry the row stands for, newest first. */
  entries: NotificationEntry[];
  /** Unread while any of its entries is. */
  read: boolean;
}

export interface NotificationDayGroup {
  label: string;
  rows: NotificationRow[];
}

export interface NotificationTrayProps {
  /** Whether the tray is open (v-model:open). */
  open?: boolean;
  /** The loaded notifications, newest first, already filtered by tab and category. */
  notifications: NotificationEntry[];
  /** The selected tab (v-model:tab). Default `"all"`. */
  tab?: NotificationTab;
  /** The selected category (v-model:category); empty for all categories. */
  category?: NotificationCategory | "";
  /** Unread notifications in all, loaded or not; shown on the Unread tab. */
  unreadCount?: number;
  /** Notifications matching the tab and category, loaded or not; offers Load older while more remain. */
  total?: number;
  /** While the first page loads, the empty state waits. */
  loading?: boolean;
  /**
   * Tailwind `left-*` class matching the sidebar width, so the tray docks to the sidebar's right edge
   * (e.g. `"left-12"` collapsed, `"left-60"` expanded). Default `"left-0"`.
   */
  offsetClass?: string;
  /** Info card shown after the tray title. */
  help?: FieldHelp;
  /** The current time, for day groups and time labels. Default: now. */
  now?: string;
}
