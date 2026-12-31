import { dayjs } from "frappe-ui";
import {
  AVATAR_THEMES,
  CATEGORY_DOCTYPES,
  CATEGORY_OPTIONS,
  FALLBACK_ICON,
  MENTION_WORD,
  REPORT_TITLE_PREFIX,
} from "./constants";
import type {
  NotificationCategory,
  NotificationDayGroup,
  NotificationEntry,
  NotificationRow,
  NotificationTab,
} from "./types";

/** A notification's category, from its title (mentions, PM reports) and linked doctype. */
export function notificationCategory(
  linkedDoctype: string | null | undefined,
  title: string | null | undefined,
): NotificationCategory | undefined {
  if (title?.toLowerCase().includes(MENTION_WORD)) return "mentions";
  if (
    linkedDoctype === "Project" &&
    title?.toLowerCase().startsWith(REPORT_TITLE_PREFIX.toLowerCase())
  )
    return "reports";
  const found = (
    Object.entries(CATEGORY_DOCTYPES) as [NotificationCategory, string[]][]
  ).find(
    ([category, doctypes]) =>
      category !== "reports" && doctypes.includes(linkedDoctype ?? ""),
  );
  return found?.[0];
}

/** The icon class for a category; a bell for kinds the filter doesn't name. */
export function categoryIcon(category: NotificationCategory | "" | undefined) {
  if (!category) return FALLBACK_ICON;
  return (
    CATEGORY_OPTIONS.find((option) => option.value === category)?.icon ??
    FALLBACK_ICON
  );
}

/** The icon class for a notification. */
export function notificationIcon(
  notification: Pick<NotificationEntry, "category">,
): string {
  return categoryIcon(notification.category);
}

/** A steady avatar colour per person. */
export function avatarTheme(name: string) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return AVATAR_THEMES[Math.abs(hash) % AVATAR_THEMES.length]!;
}

/** Days between the calendar dates of `date` and `now`. */
function daysAgo(date: string, now: string) {
  return dayjs(now).startOf("day").diff(dayjs(date).startOf("day"), "day");
}

/** Today, Yesterday, Earlier this week (the last 7 days) or Older. */
export function dayGroupLabel(createdAt: string, now: string) {
  const days = daysAgo(createdAt, now);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return "Earlier this week";
  return "Older";
}

/** A short time: `now`, `12m` and `3h` today, then `Yesterday`, a weekday, `Aug 25`, `Aug 25, 2025`. */
export function notificationTimeLabel(createdAt: string, now: string) {
  const created = dayjs(createdAt);
  const days = daysAgo(createdAt, now);
  if (days <= 0) {
    const minutes = Math.max(0, dayjs(now).diff(created, "minute"));
    if (minutes < 1) return "now";
    if (minutes < 60) return `${minutes}m`;
    return `${Math.floor(minutes / 60)}h`;
  }
  if (days === 1) return "Yesterday";
  if (days < 7) return created.format("ddd");
  if (created.year() === dayjs(now).year()) return created.format("MMM D");
  return created.format("MMM D, YYYY");
}

/**
 * Groups the notifications by day, newest first, and collapses the ones on one thread
 * (same linked document) and category within a day into one row.
 */
export function groupNotifications(
  notifications: NotificationEntry[],
  now: string,
): NotificationDayGroup[] {
  const groups: NotificationDayGroup[] = [];
  for (const entry of notifications) {
    const label = dayGroupLabel(entry.createdAt, now);
    let group = groups.find((g) => g.label === label);
    if (!group) {
      group = { label, rows: [] };
      groups.push(group);
    }
    const row: NotificationRow | undefined = entry.threadKey
      ? group.rows.find(
          (r) =>
            r.entry.threadKey === entry.threadKey &&
            r.entry.category === entry.category,
        )
      : undefined;
    if (row) {
      row.entries.push(entry);
      row.read = row.read && Boolean(entry.read);
    } else {
      group.rows.push({ entry, entries: [entry], read: Boolean(entry.read) });
    }
  }
  return groups;
}

export interface EmptyState {
  icon: string;
  title: string;
  text: string;
  /** A filter is on, so Show all notifications can reset it. */
  canReset: boolean;
}

/** What the tray says when the tab and category leave nothing to show. */
export function emptyState(
  tab: NotificationTab,
  category: NotificationCategory | "",
): EmptyState {
  const option = CATEGORY_OPTIONS.find((o) => o.value === category);
  const noun =
    category && option ? option.label.toLowerCase() : "notifications";
  if (tab === "unread") {
    return {
      icon: category ? categoryIcon(category) : "lucide-check-check",
      title: category ? `No unread ${noun}` : "You're all caught up",
      text: "Read notifications stay in All.",
      canReset: true,
    };
  }
  return {
    icon: category ? categoryIcon(category) : FALLBACK_ICON,
    title: `No ${noun} yet`,
    text: "They show up here when someone involves you.",
    canReset: Boolean(category),
  };
}
