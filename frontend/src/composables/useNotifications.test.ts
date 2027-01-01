import { describe, expect, it } from "vitest";
import {
  categoryFilters,
  toNotificationEntry,
  type NotificationDoc,
} from "./useNotifications";

const doc = (values: Partial<NotificationDoc> = {}): NotificationDoc => ({
  name: "n1",
  label: "Kabir raised a risk",
  title: "Risk assigned",
  creation: "2026-09-02 09:00:00",
  owner: "kabir@example.com",
  linked_doctype: "Risk",
  linked_document: "RISK-1",
  url: "/next-pms/projects/P1?tab=risks&risk=RISK-1",
  viewed: 0,
  ...values,
});

describe("categoryFilters", () => {
  it("matches mentions by title, and keeps them out of the other categories", () => {
    expect(categoryFilters("mentions")).toEqual([
      ["title", "like", "%mention%"],
    ]);
    expect(categoryFilters("risks")).toEqual([
      ["linked_doctype", "in", ["Risk"]],
      ["title", "not like", "%mention%"],
    ]);
  });

  it("tells PM reports from other project notifications by title", () => {
    expect(categoryFilters("reports")).toContainEqual([
      "title",
      "like",
      "PM Report%",
    ]);
    expect(categoryFilters("projects")).toContainEqual([
      "title",
      "not like",
      "PM Report%",
    ]);
  });

  it("filters nothing for all categories", () => {
    expect(categoryFilters("")).toEqual([]);
  });
});

describe("toNotificationEntry", () => {
  const users = new Map([
    [
      "kabir@example.com",
      {
        name: "kabir@example.com",
        full_name: "Kabir Nair",
        user_image: "/files/kabir.png",
      },
    ],
  ]);

  it("names the sender from the owner", () => {
    expect(toNotificationEntry(doc(), "me@example.com", users)).toMatchObject({
      id: "n1",
      category: "risks",
      text: "Kabir raised a risk",
      read: false,
      href: "/next-pms/projects/P1?tab=risks&risk=RISK-1",
      opensInDesk: false,
      sender: { name: "Kabir Nair", image: "/files/kabir.png" },
      threadKey: "Risk/RISK-1",
    });
  });

  it("falls back to the owner's email until their name loads", () => {
    expect(toNotificationEntry(doc(), "me@example.com").sender).toEqual({
      name: "kabir@example.com",
      image: undefined,
    });
  });

  it("has no sender for scheduled jobs or the user's own requests", () => {
    expect(
      toNotificationEntry(doc({ owner: "Administrator" }), "me@example.com")
        .sender,
    ).toBeUndefined();
    expect(
      toNotificationEntry(doc({ owner: "me@example.com" }), "me@example.com")
        .sender,
    ).toBeUndefined();
  });

  it("links to Desk when there is no app page", () => {
    const entry = toNotificationEntry(
      doc({
        url: null,
        linked_doctype: "Leave Application",
        linked_document: "HR-LAP-1",
        viewed: 1,
      }),
      "me@example.com",
    );
    expect(entry).toMatchObject({
      href: "/desk/leave-application/HR-LAP-1",
      opensInDesk: true,
      read: true,
      threadKey: "Leave Application/HR-LAP-1",
    });
  });
});
