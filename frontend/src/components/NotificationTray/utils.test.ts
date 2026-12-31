import { describe, expect, it } from "vitest";
import type { NotificationEntry } from "./types";
import {
  dayGroupLabel,
  emptyState,
  groupNotifications,
  notificationCategory,
  notificationTimeLabel,
} from "./utils";

const NOW = "2026-09-02 10:00:00"; // a Wednesday

describe("notificationCategory", () => {
  it.each([
    ["Project Status Update", "You got a Notes mention", "mentions"],
    ["Project Status Update", "New project note", "projects"],
    ["Project", "PM Report Ready: Atlas", "reports"],
    ["Project", "PM Report Failed: Atlas", "reports"],
    ["Project", "Project health update", "projects"],
    ["Resource Allocation", "Resource Allocation", "projects"],
    ["Timesheet", "Timesheets to review", "timesheets"],
    ["Leave Application", "Leave request", "leave"],
    ["Risk", "Risk assigned", "risks"],
    ["Customer Feedback", "Client feedback available", "feedback"],
    ["PMS Growth Initiative", "Growth initiative update", "growth"],
  ])("%s, %s → %s", (doctype, title, category) => {
    expect(notificationCategory(doctype, title)).toBe(category);
  });

  it("leaves kinds the filter doesn't name uncategorised", () => {
    expect(notificationCategory("ToDo", "Assigned")).toBeUndefined();
    expect(notificationCategory(null, null)).toBeUndefined();
  });
});

describe("dayGroupLabel", () => {
  it.each([
    ["2026-09-02 00:05:00", "Today"],
    ["2026-09-01 23:59:00", "Yesterday"],
    ["2026-08-27 09:00:00", "Earlier this week"],
    ["2026-08-26 09:00:00", "Older"],
  ])("%s → %s", (createdAt, label) => {
    expect(dayGroupLabel(createdAt, NOW)).toBe(label);
  });
});

describe("notificationTimeLabel", () => {
  it.each([
    ["2026-09-02 09:59:40", "now"],
    ["2026-09-02 09:48:00", "12m"],
    ["2026-09-02 07:10:00", "2h"],
    ["2026-09-01 08:00:00", "Yesterday"],
    ["2026-08-31 08:00:00", "Mon"],
    ["2026-08-25 08:00:00", "Aug 25"],
    ["2025-12-30 08:00:00", "Dec 30, 2025"],
  ])("%s → %s", (createdAt, label) => {
    expect(notificationTimeLabel(createdAt, NOW)).toBe(label);
  });
});

describe("groupNotifications", () => {
  const entry = (
    id: string,
    createdAt: string,
    extra: Partial<NotificationEntry> = {},
  ): NotificationEntry => ({
    id,
    text: id,
    createdAt,
    category: "feedback",
    threadKey: "/next-pms/projects/P1?tab=feedback",
    ...extra,
  });

  it("collapses a thread within a day, unread while any entry is", () => {
    const groups = groupNotifications(
      [
        entry("a", "2026-09-02 09:00:00", { read: true }),
        entry("b", "2026-09-02 08:00:00"),
        entry("c", "2026-09-01 08:00:00", { read: true }),
      ],
      NOW,
    );
    expect(groups.map((g) => g.label)).toEqual(["Today", "Yesterday"]);
    expect(groups[0]!.rows).toHaveLength(1);
    expect(groups[0]!.rows[0]!.entries.map((e) => e.id)).toEqual(["a", "b"]);
    expect(groups[0]!.rows[0]!.read).toBe(false);
    expect(groups[1]!.rows[0]!.read).toBe(true);
  });

  it("keeps other threads, other categories and entries without a thread apart", () => {
    const groups = groupNotifications(
      [
        entry("a", "2026-09-02 09:00:00"),
        entry("b", "2026-09-02 08:00:00", { threadKey: "/other" }),
        entry("c", "2026-09-02 07:00:00", { category: "mentions" }),
        entry("d", "2026-09-02 06:00:00", { threadKey: undefined }),
        entry("e", "2026-09-02 05:00:00", { threadKey: undefined }),
      ],
      NOW,
    );
    expect(groups[0]!.rows).toHaveLength(5);
  });
});

describe("emptyState", () => {
  it.each([
    ["unread", "", "You're all caught up", true],
    ["unread", "mentions", "No unread mentions", true],
    ["all", "mentions", "No mentions yet", true],
    ["all", "", "No notifications yet", false],
  ] as const)("%s + %s → %s", (tab, category, title, canReset) => {
    expect(emptyState(tab, category)).toMatchObject({ title, canReset });
  });
});
