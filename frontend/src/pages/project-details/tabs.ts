import {
  DEFAULT_TAB,
  PROJECT_TABS,
  type ProjectTab,
  type ProjectTabKey,
} from "./constants";

interface TabFlags {
  /** `boot.show_rag_trigger_page` */
  showRagStats: boolean;
  /** The project's `custom_enable_project_report_generation` */
  reportsEnabled: boolean;
  /** `session.canGeneratePmReports`: the Slack app and the report LLM settings are present */
  canGeneratePmReports: boolean;
}

/**
 * The tabs this project shows: RAG stats and Reports only when enabled, and Reports
 * only where the site can generate them.
 */
export function visibleTabs(flags: TabFlags): ProjectTab[] {
  return PROJECT_TABS.filter((tab) => {
    if (tab.value === "rag-stats") return flags.showRagStats;
    if (tab.value === "reports") {
      return flags.canGeneratePmReports && flags.reportsEnabled;
    }
    return true;
  });
}

/** The tab a `?tab=` value selects: itself when it is visible, else the default. */
export function selectedTab(
  param: string,
  tabs: readonly ProjectTab[],
): ProjectTabKey {
  return tabs.find((tab) => tab.value === param)?.value ?? DEFAULT_TAB;
}
