import { buildFilterConditions } from "@/utils/filters";
import { CHILD_TABLE_FILTER_FIELDS } from "./constants";
import type { ProjectListFilters } from "./types";

/** The page's filters as Frappe filters on Project. */
export function buildProjectFilters(filters: ProjectListFilters): unknown[][] {
  return [
    ...(filters.search && filters.searchOperator === "equals"
      ? [["project_name", "=", filters.search]]
      : []),
    ...(filters.ragStatus.length
      ? [["custom_project_rag_status", "in", filters.ragStatus.join(",")]]
      : []),
    ...(filters.phase ? [["custom_project_phase", "=", filters.phase]] : []),
    ...(filters.status ? [["status", "=", filters.status]] : []),
    ...buildFilterConditions(filters.advanced).map(([field, ...rest]) => [
      ...(CHILD_TABLE_FILTER_FIELDS[field as string] ?? [field]),
      ...rest,
    ]),
  ];
}
