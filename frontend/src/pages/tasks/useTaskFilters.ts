import { computed } from "vue";
import { useRoute } from "vue-router";
import type { FilterCondition } from "@/components/Filter";
import type {
  ListTableSearchOperator,
  ListTableSort,
  ListTableSortOrder,
} from "@/components/ListTable";
import { useQueryPatch } from "@/composables/useQueryPatch";
import { parseJSONArrayParam, queryString } from "@/utils/query";
import { DEFAULT_TASK_SORT } from "./constants";
import type { TaskListFilters, TaskListStatus } from "./types";

const FILTER_PARAMS = [
  "search",
  "searchOp",
  "project",
  "projectLabel",
  "status",
  "advanced",
] as const;

/**
 * The task list's filters and sort, kept in the route query so a reload or a shared link
 * restores them. Param names and encodings stay as they were, so old bookmarks work.
 */
export function useTaskFilters() {
  const route = useRoute();
  const patchQuery = useQueryPatch();

  const filters = computed<TaskListFilters>(() => ({
    search: queryString(route.query.search),
    searchOperator:
      queryString(route.query.searchOp) === "equals" ? "equals" : "like",
    project: queryString(route.query.project),
    projectLabel: queryString(route.query.projectLabel),
    // Older links wrote `status` through encodeURI, so read it back the same way.
    status: parseJSONArrayParam<TaskListStatus>(
      queryString(route.query.status),
      decodeURI,
    ),
    advanced: parseJSONArrayParam<FilterCondition>(
      queryString(route.query.advanced),
    ),
  }));

  const sort = computed<ListTableSort>(() => ({
    field: queryString(route.query.sortField) || DEFAULT_TASK_SORT.field,
    order: (queryString(route.query.sortOrder) ||
      DEFAULT_TASK_SORT.order) as ListTableSortOrder,
  }));

  function setSearch(search: string) {
    patchQuery({ search });
  }

  function setSearchOperator(operator: ListTableSearchOperator) {
    patchQuery({ searchOp: operator === "equals" ? operator : "" });
  }

  function setProject(project: string, label?: string) {
    patchQuery({ project, projectLabel: project ? label : "" });
  }

  function setStatus(status: TaskListStatus[]) {
    patchQuery({
      status: status.length ? encodeURI(JSON.stringify(status)) : "",
    });
  }

  function setAdvanced(advanced: FilterCondition[]) {
    patchQuery({ advanced: advanced.length ? JSON.stringify(advanced) : "" });
  }

  /** The default sort leaves the URL, as a fresh page has it. */
  function setSort(next: ListTableSort | null) {
    const isDefault =
      next?.field === DEFAULT_TASK_SORT.field &&
      next.order === DEFAULT_TASK_SORT.order;
    const kept = isDefault ? null : next;
    patchQuery({ sortField: kept?.field, sortOrder: kept?.order });
  }

  /** As CRM's Filter ✕: empties the quick filters and the Filter rows; the sort stays. */
  function resetFilters() {
    patchQuery(Object.fromEntries(FILTER_PARAMS.map((key) => [key, ""])));
  }

  return {
    filters,
    sort,
    setSearch,
    setSearchOperator,
    setProject,
    setStatus,
    setAdvanced,
    setSort,
    resetFilters,
  };
}
