import { describe, expect, it } from "vitest";
import {
  canMove,
  cycleSort,
  displayKeys,
  flipSort,
  gridTracks,
  hideColumn,
  moveColumn,
  parseWidths,
  reorderGroup,
  serializeWidths,
  showColumn,
  togglePin,
} from "./layout";

const layout = { order: ["a", "b", "c", "d"], pinned: ["c"] };

describe("displayKeys", () => {
  it("puts pinned columns first in pin order", () => {
    expect(displayKeys({ order: ["a", "b", "c"], pinned: ["c", "a"] })).toEqual(
      ["c", "a", "b"],
    );
  });

  it("ignores pins of hidden columns", () => {
    expect(displayKeys({ order: ["a"], pinned: ["z"] })).toEqual(["a"]);
  });
});

describe("gridTracks", () => {
  it("shares space 2fr then 1fr, with set widths in px", () => {
    expect(
      gridTracks(
        [
          { key: "a", label: "" },
          { key: "b", label: "" },
          { key: "c", label: "" },
        ],
        { b: 120 },
      ),
    ).toEqual(["minmax(0, 2fr)", "120px", "minmax(0, 1fr)"]);
  });

  it("adds a filler track when every column has a width", () => {
    expect(
      gridTracks(
        [
          { key: "a", label: "" },
          { key: "x", label: "", fixedWidth: "96px" },
        ],
        { a: 200 },
      ),
    ).toEqual(["200px", "96px", "minmax(0, 1fr)"]);
  });
});

describe("togglePin", () => {
  it("pins up to the limit and unpins", () => {
    expect(togglePin(["a"], "b", 2)).toEqual(["a", "b"]);
    expect(togglePin(["a", "b"], "c", 2)).toEqual(["a", "b"]);
    expect(togglePin(["a", "b"], "a", 2)).toEqual(["b"]);
  });
});

describe("moveColumn", () => {
  it("moves within the unpinned group, skipping pinned columns", () => {
    expect(moveColumn(layout, "b", 1)).toEqual({
      order: ["a", "d", "c", "b"],
      pinned: ["c"],
    });
  });

  it("returns null at the group's edge", () => {
    expect(moveColumn(layout, "a", -1)).toBeNull();
    expect(moveColumn(layout, "c", 1)).toBeNull();
    expect(canMove(layout, "c", -1)).toBe(false);
    expect(canMove(layout, "a", 1)).toBe(true);
  });

  it("reorders pins among themselves", () => {
    expect(
      moveColumn({ order: ["a", "b", "c"], pinned: ["a", "b"] }, "b", -1),
    ).toEqual({ order: ["a", "b", "c"], pinned: ["b", "a"] });
  });
});

describe("reorderGroup", () => {
  it("drops a column on another's place", () => {
    expect(reorderGroup(layout, "d", "a")).toEqual({
      order: ["d", "a", "c", "b"],
      pinned: ["c"],
    });
  });

  it("refuses a drop in the other group", () => {
    expect(reorderGroup(layout, "a", "c")).toBe(layout);
  });
});

describe("showColumn and hideColumn", () => {
  it("adds a shown column at the end", () => {
    expect(showColumn(["a", "b"], "z")).toEqual(["a", "b", "z"]);
  });

  it("hides a column and drops its pin", () => {
    expect(hideColumn(layout, "c")).toEqual({
      order: ["a", "b", "d"],
      pinned: [],
    });
  });
});

describe("widths", () => {
  it("round-trips through the query param", () => {
    const known = new Set(["a", "b"]);
    expect(parseWidths(serializeWidths({ a: 120.4, b: 30 }), known)).toEqual({
      a: 120,
      b: 60,
    });
    expect(parseWidths("z:100,a:x,b:90", known)).toEqual({ b: 90 });
  });
});

describe("sort cycles", () => {
  const fallback = { field: "modified", order: "desc" } as const;

  it("goes asc, desc, then back to the default", () => {
    expect(cycleSort(fallback, "name", fallback)).toEqual({
      field: "name",
      order: "asc",
    });
    expect(
      cycleSort({ field: "name", order: "asc" }, "name", fallback),
    ).toEqual({ field: "name", order: "desc" });
    expect(
      cycleSort({ field: "name", order: "desc" }, "name", fallback),
    ).toEqual(fallback);
  });

  it("starts desc and flips", () => {
    expect(flipSort(null, "name")).toEqual({ field: "name", order: "desc" });
    expect(flipSort({ field: "name", order: "desc" }, "name")).toEqual({
      field: "name",
      order: "asc",
    });
  });
});
