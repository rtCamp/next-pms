import type {
  ProjectMember,
  ProjectMemberWeekPayload,
  ProjectRef,
  ProjectWeekProjectsPayload,
} from "./types";

function upsertMember(
  members: ProjectMember[],
  member: ProjectMember,
): ProjectMember[] {
  return members.some((current) => current.employee === member.employee)
    ? members.map((current) =>
        current.employee === member.employee ? member : current,
      )
    : [...members, member];
}

/**
 * The page with the employee added or replaced on the projects `payload` lists, dropped
 * from those it omits, and projects left without members removed.
 */
function reconcileEmployeeWeek(
  page: ProjectWeekProjectsPayload,
  { employee, projects: incoming }: ProjectMemberWeekPayload,
): ProjectWeekProjectsPayload {
  return {
    ...page,
    projects: page.projects
      .map((project) => {
        const incomingProject = incoming[project.project];
        return {
          ...project,
          members: incomingProject
            ? upsertMember(project.members, incomingProject.member)
            : project.members.filter((member) => member.employee !== employee),
        };
      })
      .filter((project) => project.members.length > 0),
  };
}

/**
 * The loaded pages with a realtime employee-week applied, or `null` when a project was
 * added or dropped, which shifts the paging, so the pages have to be reloaded.
 */
export function applyRealtimeToPages(
  pages: ProjectWeekProjectsPayload[],
  payload: ProjectMemberWeekPayload,
): ProjectWeekProjectsPayload[] | null {
  const loadedIds = new Set(
    pages.flatMap((page) => page.projects.map((project) => project.project)),
  );
  if (Object.keys(payload.projects).some((id) => !loadedIds.has(id))) {
    return null;
  }
  const nextPages = pages.map((page) => reconcileEmployeeWeek(page, payload));
  const droppedProject = nextPages.some(
    (page, index) => page.projects.length < pages[index].projects.length,
  );
  return droppedProject ? null : nextPages;
}

// A fixed locale rather than the browser's, ignoring case and accents, as the database's
// collation does.
const collator = new Intl.Collator("en", { sensitivity: "base" });

/** Orders like the server pages projects: by `project_name`, then by id. */
function compareProjects(a: ProjectRef, b: ProjectRef): number {
  return (
    collator.compare(a.project_name ?? "", b.project_name ?? "") ||
    collator.compare(a.project, b.project)
  );
}

/**
 * Whether another user's change to `employee`'s week can show on the loaded pages: the
 * employee is on a loaded project, the week has time on a loaded project, or on one that
 * sorts into the loaded range, which only a project new to the week can. Says yes when
 * the event names no projects.
 */
export function changeTouchesPages(
  pages: ProjectWeekProjectsPayload[],
  employee: string,
  projects: ProjectRef[] | undefined,
): boolean {
  if (!projects) return true;
  const loaded = pages.flatMap((page) => page.projects);
  if (
    loaded.some((project) =>
      project.members.some((member) => member.employee === employee),
    )
  ) {
    return true;
  }
  const loadedIds = new Set(loaded.map((project) => project.project));
  const unloaded = projects.filter(({ project }) => !loadedIds.has(project));
  if (unloaded.length < projects.length) return true;
  if (unloaded.length === 0) return false;
  const last = loaded.at(-1);
  if (!last || !pages.at(-1)?.has_more) return true;
  return unloaded.some((project) => compareProjects(project, last) <= 0);
}
