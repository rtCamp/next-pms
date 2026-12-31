import { computed } from "vue";
import { useRoute } from "vue-router";
import type { FilterCondition } from "@/components/Filter";
import type { ListTableSearchOperator } from "@/components/ListTable";
import type { SortOrder, SortState } from "@/components/SortSelector";
import { useQueryPatch } from "@/composables/useQueryPatch";
import { parseJSONArrayParam, queryString } from "@/utils/query";
import {
  DEFAULT_PROJECT_SORT,
  FILTER_PARAM_KEYS,
  MONETARY_SORT_FIELDS,
} from "./constants";
import type { ProjectListFilters, ProjectStatus, RagStatus } from "./types";

const CLEARABLE_FILTER_PARAMS = [
  "search",
  "searchOp",
  "rag",
  "phase",
  "status",
  "advanced",
  "currency",
];

/** The site's default currency, which the filters start with. */
export function defaultCurrency(): string {
  return window.boot?.sysdefaults?.currency ?? "INR";
}

/**
 * The projects page's filters and sort, kept in the route query so a reload, a shared
 * link or a saved view restores them. Param names and encodings stay as they were, so
 * old links and saved views still work.
 */
export function useProjectFilters() {
  const route = useRoute();
  const patchQuery = useQueryPatch();

  const filters = computed<ProjectListFilters>(() => ({
    search: queryString(route.query.search),
    searchOperator:
      queryString(route.query.searchOp) === "equals" ? "equals" : "like",
    // Older links wrote `rag` through encodeURI, so read it back the same way.
    ragStatus: parseJSONArrayParam<RagStatus>(
      queryString(route.query.rag),
      decodeURI,
    ),
    phase: queryString(route.query.phase),
    status: queryString(route.query.status) as ProjectStatus | "",
    advanced: parseJSONArrayParam<FilterCondition>(
      queryString(route.query.advanced),
    ),
    currency: queryString(route.query.currency),
  }));

  const sort = computed<SortState>(() => ({
    field: queryString(route.query.sortField) || DEFAULT_PROJECT_SORT.field,
    order: (queryString(route.query.sortOrder) ||
      DEFAULT_PROJECT_SORT.order) as SortOrder,
  }));

  function setSearch(search: string) {
    patchQuery({ search });
  }

  function setSearchOperator(operator: ListTableSearchOperator) {
    patchQuery({ searchOp: operator === "equals" ? operator : "" });
  }

  function setRagStatus(ragStatus: RagStatus[]) {
    patchQuery({
      rag: ragStatus.length ? encodeURI(JSON.stringify(ragStatus)) : "",
    });
  }

  function setPhase(phase: string) {
    patchQuery({ phase });
  }

  function setStatus(status: ProjectStatus | "") {
    patchQuery({ status });
  }

  /** Clearing the currency also drops a sort on an amount, which needs one. */
  function setCurrency(currency: string) {
    const dropSort =
      !currency && MONETARY_SORT_FIELDS.includes(sort.value.field);
    return patchQuery({
      currency,
      ...(dropSort ? { sortField: "", sortOrder: "" } : {}),
    });
  }

  function setAdvanced(advanced: FilterCondition[]) {
    patchQuery({ advanced: advanced.length ? JSON.stringify(advanced) : "" });
  }

  /** The default sort leaves the URL, as a fresh page has it. */
  function setSort(next: SortState | null) {
    const isDefault =
      next?.field === DEFAULT_PROJECT_SORT.field &&
      next.order === DEFAULT_PROJECT_SORT.order;
    const kept = isDefault ? null : next;
    patchQuery({ sortField: kept?.field, sortOrder: kept?.order });
  }

  /** Puts every filter back as it was before any changes (the view switch uses it). */
  function resetFilters() {
    patchQuery(Object.fromEntries(FILTER_PARAM_KEYS.map((key) => [key, ""])));
  }

  /**
   * As CRM's Filter ✕: empties the quick filters, the currency and the Filter rows, and
   * keeps the sort unless it's on an amount, which needs a currency.
   */
  function clearFilters() {
    const dropSort = MONETARY_SORT_FIELDS.includes(sort.value.field);
    patchQuery({
      ...Object.fromEntries(CLEARABLE_FILTER_PARAMS.map((key) => [key, ""])),
      ...(dropSort ? { sortField: "", sortOrder: "" } : {}),
    });
  }

  /** What the Filter button counts besides its rows; any currency counts. */
  const quickFilterCount = computed(
    () =>
      Number(filters.value.search !== "") +
      Number(filters.value.ragStatus.length > 0) +
      Number(filters.value.phase !== "") +
      Number(filters.value.status !== "") +
      Number(filters.value.currency !== ""),
  );

  return {
    filters,
    sort,
    setSearch,
    setSearchOperator,
    setRagStatus,
    setPhase,
    setStatus,
    setCurrency,
    setAdvanced,
    setSort,
    resetFilters,
    clearFilters,
    quickFilterCount,
  };
}
