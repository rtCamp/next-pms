import { describe, expect, it } from "vitest";
import { filterMeetings } from "./meetings";
import type { Meeting } from "./types";

const meeting = (overrides: Partial<Meeting>): Meeting => ({
  name: "m1",
  title: "Weekly sync",
  date: "2026-12-07",
  url: "/desk/meeting/m1",
  markdown: "**\\[00:01\\] Ann:** Ship the snake\\_case fix",
  ...overrides,
});

const meetings = [
  meeting({}),
  meeting({ name: "m2", title: "Kick-off", markdown: "Budget" }),
];

const names = (filters: Parameters<typeof filterMeetings>[1]) =>
  filterMeetings(meetings, filters).map((item) => item.name);

describe("filterMeetings", () => {
  it("keeps every meeting without a search, in order", () => {
    expect(names({ title: " ", description: "", author: "" })).toEqual([
      "m1",
      "m2",
    ]);
  });

  it("searches the title and the text, ignoring case", () => {
    expect(names({ title: "KICK", description: "", author: "" })).toEqual([
      "m2",
    ]);
    expect(names({ title: "", description: " budget ", author: "" })).toEqual([
      "m2",
    ]);
    expect(names({ title: "kick", description: "ann", author: "" })).toEqual(
      [],
    );
  });

  it("searches the text as shown, without Markdown's escapes", () => {
    expect(
      names({ title: "", description: "[00:01] ann", author: "" }),
    ).toEqual(["m1"]);
    expect(names({ title: "", description: "snake_case", author: "" })).toEqual(
      ["m1"],
    );
  });

  it("hides meetings when a note author is picked", () => {
    expect(
      names({ title: "", description: "", author: "ann@example.com" }),
    ).toEqual([]);
  });
});
