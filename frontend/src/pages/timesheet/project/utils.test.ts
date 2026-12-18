import { describe, expect, it } from "vitest";
import type {
  ProjectMember,
  ProjectWeekProject,
  ProjectWeekProjectsPayload,
} from "./types";
import { changeTouchesPages } from "./utils";

function project(
  id: string,
  name: string | null,
  employees: string[],
): ProjectWeekProject {
  return {
    project: id,
    project_name: name,
    members: employees.map(
      (employee) => ({ employee, label: employee }) as ProjectMember,
    ),
  };
}

function page(
  projects: ProjectWeekProject[],
  hasMore: boolean,
): ProjectWeekProjectsPayload {
  return {
    start_date: "2026-12-14",
    end_date: "2026-12-20",
    dates: [],
    projects,
    total_count: 0,
    has_more: hasMore,
  };
}

// Loaded: the first page of a longer list, Apollo and Beacon.
const PAGES = [
  page(
    [
      project("PROJ-1", "Apollo", ["EMP-1"]),
      project("PROJ-2", "Beacon", ["EMP-2"]),
    ],
    true,
  ),
];

describe("changeTouchesPages", () => {
  it("is touched when the employee is on a loaded project", () => {
    expect(changeTouchesPages(PAGES, "EMP-2", [])).toBe(true);
  });

  it("is touched when the week has time on a loaded project", () => {
    expect(
      changeTouchesPages(PAGES, "EMP-9", [
        { project: "PROJ-1", project_name: "Apollo" },
      ]),
    ).toBe(true);
  });

  it("is not touched by a project that sorts after the loaded range", () => {
    expect(
      changeTouchesPages(PAGES, "EMP-9", [
        { project: "PROJ-7", project_name: "Zephyr" },
      ]),
    ).toBe(false);
  });

  it("is touched by a new project that sorts into the loaded range", () => {
    expect(
      changeTouchesPages(PAGES, "EMP-9", [
        { project: "PROJ-8", project_name: "atlas" },
      ]),
    ).toBe(true);
  });

  it("orders names case-insensitively, then by id, like the server", () => {
    expect(
      changeTouchesPages(PAGES, "EMP-9", [
        { project: "PROJ-3", project_name: "beacon" },
      ]),
    ).toBe(false);
    expect(
      changeTouchesPages(PAGES, "EMP-9", [
        { project: "PROJ-0", project_name: "BEACON" },
      ]),
    ).toBe(true);
  });

  it("orders accented names as their base letter, whatever the browser's language", () => {
    // Swedish sorts Ä after Z; the database, like the fixed English order, as A.
    expect(
      changeTouchesPages(PAGES, "EMP-9", [
        { project: "PROJ-6", project_name: "Ärzte" },
      ]),
    ).toBe(true);
  });

  it("is touched by a project without a name, which sorts first", () => {
    expect(
      changeTouchesPages(PAGES, "EMP-9", [
        { project: "PROJ-9", project_name: null },
      ]),
    ).toBe(true);
  });

  it("is touched by any unloaded project once every page is loaded", () => {
    const complete = [page(PAGES[0].projects, false)];
    expect(
      changeTouchesPages(complete, "EMP-9", [
        { project: "PROJ-7", project_name: "Zephyr" },
      ]),
    ).toBe(true);
  });

  it("is not touched when an absent employee's week has no time", () => {
    expect(changeTouchesPages(PAGES, "EMP-9", [])).toBe(false);
  });

  it("is touched when the event names no projects", () => {
    expect(changeTouchesPages(PAGES, "EMP-9", undefined)).toBe(true);
  });
});
