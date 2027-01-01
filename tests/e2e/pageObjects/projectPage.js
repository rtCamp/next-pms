import { expect } from "allure-playwright";
import path from "path";
import { readJSONFile } from "../utils/fileUtils.js";
import { gotoWithRetry } from "../utils/navigation.js";
import { scaleTimeout } from "../utils/timeouts";
import { ListTableMenu } from "./listTableMenu";

// Filter keys mapped to the labels the filter panel's "Field" dropdown offers.
const FILTER_FIELD_LABELS = {
  projectType: "Project Type",
  businessUnit: "Business Unit",
  billingType: "Billing type",
  customer: "Customer",
  projectManager: "Project Manager",
};

const exactly = (text) =>
  new RegExp(`^${String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");

// The endpoint every project-list read ultimately waits on. Mirrors
// PROJECTS_VIEW_METHOD in frontend/packages/app/src/pages/projects/constants.ts.
const PROJECTS_VIEW_METHOD =
  "next_pms.next_projects.api.project.get_projects_view";

export class ProjectPage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;

    // Column, sort and header menus shared with the Tasks list.
    this.listMenu = new ListTableMenu(page);

    // The quick search is a type="search" box named after the field it matches.
    this.searchBar = page.getByRole("searchbox", { name: "Project name" });
    // Toggles the search between "Match: Like" and "Match: Equals".
    this.searchOperatorButton = page.getByRole("button", { name: /^Match: / });
    // The project rows. Each row is itself a link to the project
    // (<a role="row" href="/next-pms/projects/<id>">), which also keeps the
    // header row out.
    this.projectListItems = page
      .getByRole("table", { name: "Projects" })
      .locator('a[href^="/next-pms/projects/"]');
    // Each row's name: the Project name column is required and pinned first,
    // and its text span carries the full name as a title (the health dot
    // beside it is a titled role="img").
    this.projectNames = this.projectListItems.locator(
      ':scope > [role="cell"]:first-child span[title]:not([role])',
    );

    //Filter panel - a query-builder: "Where <Field> <Operator> <Value>"
    this.filterButton = page.getByRole("button", { name: "Filter" }).first();
    this.clearAllFiltersButton = page.getByRole("button", {
      name: "Clear all filters",
    });
    this.addFilterButton = page.getByText("Add filter");
    this.filterFieldInput = page.getByPlaceholder("Field");
    this.filterOperatorInput = page.getByPlaceholder("Operator");
    this.filterValueInput = page.getByPlaceholder("Value");

    //Currency has its own combobox, outside the query-builder. Found by role:
    // the toolbar's selects sit beside hidden copies that size them to their
    // widest option, and a placeholder match would find those too.
    this.currencySearchBar = page.getByRole("combobox", { name: "Currency" });
    this.currencyClearButton = page.getByRole("button", {
      name: "Clear currency",
    });
    this.currencyOption = (code) =>
      page.getByRole("option", { name: code, exact: true });

    this.projectsTable = page.getByRole("table", { name: "Projects" });
    this.columnHeader = (label) => this.listMenu.header(label);

    //Select filter option
    this.selectFilterOption = (filterOption) =>
      page.getByRole("option", { name: `${filterOption}` });

    // Sorting sits in the More menu's "Sort" panel, which lists the sortable
    // fields as radio items; the active one is aria-checked. Picking a new
    // field sorts descending, picking the active one flips it.
    this.sortPanel = this.listMenu.sortPanel;

    // The empty state reads "No projects found." with nothing filtered, and
    // "No projects match these filters" (with a Clear filters button) otherwise.
    this.noResultsCell = page.getByText(
      // Unanchored: the paragraph's text keeps the template's surrounding spaces.
      /No projects found\.|No projects match these filters/,
    );

    // Views sit in one menu behind the breadcrumb's view button, labelled
    // "Switch view, current view: <view>". The menu lists the built-in views,
    // every saved view, and "Create View".
    this.viewMenuButton = page
      .getByRole("button", { name: /^Switch view/ })
      .first();
    this.viewMenuItem = (viewName) =>
      page.getByRole("menuitem").filter({ hasText: viewName }).first();

    //Create View
    this.createViewButton = page
      .getByRole("menuitem")
      .filter({ hasText: /^Create View$/ });
    this.viewNameInput = page.getByPlaceholder("View Name");
    this.createButton = page.getByRole("button", {
      name: "Create",
      exact: true,
    });
    // Views are private unless this is ticked in the create dialog.
    this.makeViewPublicCheckbox = page.getByText("Make this view public");

    // Per-view actions (Duplicate / Edit / Make Public / Delete) sit behind an
    // unlabelled menu button that only appears while its row is hovered.
    this.viewRowMenuButton = (viewName) =>
      page
        .getByRole("menuitem")
        .filter({ hasText: viewName })
        .first()
        .getByRole("button", { name: `${viewName} actions`, exact: true });
    this.deleteViewButton = page
      .getByRole("menuitem")
      .filter({ hasText: /^Delete$/ });

    //Private Views
    this.privateViewsButton = page.getByRole("button", {
      name: "Private Views",
    });

    //Public views
    this.publicViewsButton = page.getByRole("button", { name: "Public Views" });

    this.gotoPublicView = (publicViewName) =>
      page.locator(`a[title="${publicViewName}"]`);

    //List of projects displayed in the Retainer public view
    this.projectListItemsInRetainerView = page.locator(
      "//table//tbody//tr//td[2]//p",
    );

    // Toasts render inside the notifications region, with the message split
    // across nested elements - match on text rather than an exact-text node.
    this.toastNotification = (notificationMessage) =>
      page
        .getByRole("region", { name: /notification/i })
        .getByText(notificationMessage);

    //Project table headers
    this.projectTableHeader = (headerName) => this.listMenu.header(headerName);

    //Project row locators
    // The name span's title is the full project name. Exact, so the person
    // cells' "Filter by <name>" titles never match.
    this.projectRow = (projectName) =>
      this.projectListItems.filter({
        has: page.getByTitle(projectName, { exact: true }),
      });

    // Clicking the name opens the project, as the whole row is its link.
    this.projectNameCell = (projectName) =>
      this.projectRow(projectName)
        .getByTitle(projectName, { exact: true })
        .first();

    this.projectTypeCell = (projectName, projectType) =>
      this.projectRow(projectName)
        .getByRole("cell", { name: projectType, exact: true })
        .first();

    this.statusCell = (projectName, status) =>
      this.projectRow(projectName).locator(
        `xpath=.//td//div[normalize-space(text())="${status}"]`,
      );

    this.businessUnitCell = (projectName, businessUnit) =>
      this.projectRow(projectName).locator(
        `xpath=.//p[@title="${businessUnit}"]`,
      );

    this.billingTypeCell = (projectName, billingType) =>
      this.projectRow(projectName).locator(
        `xpath=.//td//div[normalize-space(text())="${billingType}"]`,
      );

    this.currencyCell = (projectName, currency) =>
      this.projectRow(projectName).locator(`xpath=.//p[@title="${currency}"]`);
  }
  /**
   * Loads test data from a JSON file.
   * @param {string} jsonDir - Directory containing JSON files.
   * @param {string} fileName - Name of the JSON file to load.
   * @returns {Object} Parsed JSON data.
   */
  async loadTestData(jsonDir, fileName) {
    const stubPath = path.join(jsonDir, fileName);
    const data = await readJSONFile(stubPath);
    return data;
  }

  /**
   * Navigates to the project page and waits for it to fully load.
   */
  async goto() {
    await gotoWithRetry(this.page, "/next-pms/projects?status=Open");
  }

  /**
   * Perform a search using the search bar.
   * @param {string} query - The search query.
   */
  async searchProject(query) {
    // The search is debounced, so the page can sit idle before the refetch goes out;
    // wait for the request that carries the query, not one already in flight.
    const refetched = this.waitForProjectList(query);
    await this.searchBar.fill(query);
    await this.searchBar.press("Enter"); // Simulate pressing Enter to trigger the search
    await refetched;
    await this.page
      .waitForLoadState("networkidle", { timeout: 5000 })
      .catch(() => {}); // Wait for the search results to load
  }

  /**
   * Get the list of project names currently displayed.
   */
  /**
   * Applies a sort by field label from the Sort panel. A new field sorts
   * descending; calling it again with the same field flips the direction.
   */
  async sortBy(fieldLabel) {
    const refetched = this.waitForProjectList();
    await this.listMenu.sortBy(fieldLabel);
    await refetched;
  }

  async getProjectList() {
    await this.page
      .waitForLoadState("networkidle", { timeout: 5000 })
      .catch(() => {});
    const projectNames = await this.projectOrder();
    const totalCount = projectNames.length;
    return { projectNames, totalCount };
  }

  /**
   * Check if the "No results" message is visible.
   * @returns {Promise<boolean>} - True if "No results" is visible, false otherwise.
   */
  async isNoResultsVisible() {
    // Report rather than assert, so the caller's own expectation produces the
    // failure message. Also confirm the grid really is empty: the empty-state
    // text alone could linger while rows are present.
    const emptyState = await this.noResultsCell
      .first()
      .isVisible({ timeout: scaleTimeout(10000) })
      .catch(() => false);
    const rowCount = await this.projectListItems.count();

    return emptyState && rowCount === 0;
  }

  /**
   * Apply all filters provided.
   *
   * Filtering goes through the panel's query-builder ("Where <Field> <Operator>
   * <Value>"). Conditions are always ANDed - the panel offers no OR and no
   * multi-value operator - so passing several values for one field narrows to
   * nothing rather than matching any of them.
   * @param {Object} filters - e.g. { projectType, businessUnit, billingType, customer, currency }
   */
  async applyFilters(filters) {
    let hasCondition = false;

    for (const [key, rawValue] of Object.entries(filters)) {
      if (!rawValue) continue;
      const values = Array.isArray(rawValue) ? rawValue : [rawValue];
      if (values.length === 0) continue;

      // Currency sits outside the query-builder, in its own combobox.
      if (key === "currency") {
        await this.currencySearchBar.click();
        await this.currencySearchBar.fill(values[0]);
        const refetched = this.waitForProjectList();
        await this.page
          .getByRole("option", { name: exactly(values[0]) })
          .first()
          .click();
        await refetched;
        await this.page
          .waitForLoadState("networkidle", { timeout: 5000 })
          .catch(() => {});
        continue;
      }

      const fieldLabel = FILTER_FIELD_LABELS[key];
      if (!fieldLabel) {
        throw new Error(
          `Filter "${key}" is not selectable in the project filter panel. ` +
            `Available: ${Object.keys(FILTER_FIELD_LABELS).join(", ")}, currency.`,
        );
      }

      for (const value of values) {
        await this.addFilterCondition(fieldLabel, value, hasCondition);
        hasCondition = true;
      }
    }
  }

  /**
   * Adds a single "<Field> Equals <Value>" condition to the filter panel.
   */
  async addFilterCondition(
    fieldLabel,
    value,
    needsNewRow,
    operator = "Equals",
  ) {
    if (
      !(await this.filterFieldInput
        .first()
        .isVisible()
        .catch(() => false))
    ) {
      // goto() only waits for domcontentloaded, so clicking straight away can
      // land while the list is still hydrating and the panel never opens. Wait
      // for the page to be interactive first, then give the panel time to
      // render. Do not click twice as a retry - the trigger toggles, so a second
      // click closes the panel the first one opened.
      await this.searchBar.waitFor({
        state: "visible",
        timeout: scaleTimeout(20000),
      });
      await this.page.waitForTimeout(1500);
      await this.filterButton.click();
      await this.filterFieldInput
        .first()
        .waitFor({ state: "visible", timeout: scaleTimeout(20000) });
    }
    if (needsNewRow) {
      await this.addFilterButton.click();
    }

    // A new condition is appended, so its inputs are the last ones rendered.
    const field = this.filterFieldInput.last();
    await field.click();
    await field.fill(fieldLabel);
    await this.page
      .getByRole("option", { name: exactly(fieldLabel) })
      .first()
      .click();

    const operatorInput = this.filterOperatorInput.last();
    await operatorInput.click();
    await this.page
      .getByRole("option", { name: exactly(operator) })
      .first()
      .click();

    const valueInput = this.filterValueInput.last();
    await valueInput.click();
    // Long option lists render only their first entries; typing narrows them.
    await valueInput.fill(value).catch(() => {});

    // Wait for the list the new condition produces before anything reads the
    // rows. networkidle alone is not a barrier here: the refetch is debounced,
    // so the page can be idle in the gap before the request even goes out. That
    // is how TC116 came to compare the pre-filter list against itself - the
    // failure screenshot shows the list spinner still turning. A repeat of a
    // query frappe-ui has already run is served from cache with no request at
    // all, so the wait gives up quietly rather than failing when none arrives.
    const refetched = this.waitForProjectList();

    await this.page
      .getByRole("option", { name: exactly(value) })
      .first()
      .click();

    await refetched;
    await this.page
      .waitForLoadState("networkidle", { timeout: 5000 })
      .catch(() => {});
  }

  /**
   * Resolves on the next project-list response, or quietly after a bounded wait
   * when the query is served from cache. Start it before the action that
   * triggers the refetch.
   */
  waitForProjectList(query) {
    const carries = (resp) => {
      if (!query) return true;
      const request = resp.request();
      const sent = `${decodeURIComponent(request.url()).replace(/\+/g, " ")} ${request.postData() ?? ""}`;
      return sent.includes(query);
    };
    return this.page
      .waitForResponse(
        (resp) => resp.url().includes(PROJECTS_VIEW_METHOD) && carries(resp),
        {
          timeout: scaleTimeout(15000),
        },
      )
      .catch(() => {});
  }

  /**
   * Clears every applied filter. The panel only exposes "Clear all filters", so
   * filters can no longer be cleared individually and any argument is ignored.
   */
  async clearFilters() {
    if (await this.clearAllFiltersButton.isVisible().catch(() => false)) {
      await this.clearAllFiltersButton.click();
      await this.page
        .waitForLoadState("networkidle", { timeout: 5000 })
        .catch(() => {});
    }
  }

  /**
   * Create a private view
   * @param {string} viewName - The name of the view to create.
   */
  async createPrivateView(viewName) {
    await this.openViewMenu();
    await this.createViewButton.click();
    await this.viewNameInput.fill(viewName);
    // Leave "Make this view public" unticked - that is what makes it private.
    await this.createButton.click();
    await this.page
      .waitForLoadState("networkidle", { timeout: 5000 })
      .catch(() => {});
    await this.page.waitForTimeout(2000);

    // Creating a view activates it (?view=<id>), and while a view is active the
    // menu trigger renders only its icon with no accessible name, so it cannot
    // be located. Navigating back to the plain project list clears the active
    // view, restoring the "List view" label - and it proves the view persisted
    // rather than only landing in local state.
    await this.goto();
    await this.page.waitForTimeout(3000);

    // The new view is listed as a menu item rather than a link.
    await this.openViewMenu();
    await expect(this.viewMenuItem(viewName)).toBeVisible({
      timeout: scaleTimeout(15000),
    });
  }

  /**
   * Opens the saved-views menu. The trigger is labelled "List view" until a
   * saved view is active, after which it shows that view's icon.
   */
  async openViewMenu() {
    if (
      await this.createViewButton
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      return;
    }
    await this.viewMenuButton.click({ force: true });
    await this.createViewButton
      .first()
      .waitFor({ state: "visible", timeout: scaleTimeout(15000) });
  }

  async closeViewMenu() {
    await this.page.keyboard.press("Escape");
    await this.page.waitForTimeout(600);
  }
  /**
   * Delete a view by its name.
   * @param {string} viewName - The name of the view to delete.
   */
  async deletePrivateView(viewName, notification) {
    // Start from the plain list so the menu trigger is labelled "List view";
    // with a view active it renders as a bare icon with no accessible name.
    if ((await this.viewMenuButton.count()) === 0) {
      await this.goto();
      await this.page.waitForTimeout(2500);
    }
    await this.openViewMenu();

    // Each view row carries its own actions menu (Duplicate / Edit /
    // Make Public / Delete) behind an unlabelled button that only renders while
    // the row is hovered, so hover before reaching for it.
    const row = this.viewMenuItem(viewName);
    await row.waitFor({ state: "visible", timeout: scaleTimeout(15000) });
    await row.hover();
    await this.page.waitForTimeout(600);

    await this.viewRowMenuButton(viewName).click({ force: true });
    await this.deleteViewButton
      .first()
      .waitFor({ state: "visible", timeout: scaleTimeout(10000) });
    await this.deleteViewButton.first().click();
    await this.page.waitForTimeout(1500);

    // A confirmation step may follow; take it when it appears.
    const confirm = this.page
      .getByRole("button", { name: /^(Delete|Confirm|Yes)$/ })
      .first();
    if (await confirm.isVisible().catch(() => false)) {
      await confirm.click();
    }

    await expect(this.toastNotification(notification)).toBeVisible({
      timeout: scaleTimeout(15000),
    });
  }
  /**
   * Create a project using the provided payload.
   * @param {Object} payload - The project data to create.
   */
  async createProject(payload) {
    await this.page
      .getByRole("button", { name: "Add project", exact: true })
      .click();
    await this.page.getByPlaceholder("Project Name").fill(payload.project_name);

    // Company and customer are required fields in the redesigned dialog.
    if (payload.company) {
      const company = this.page.getByPlaceholder("Select company");
      await company.click();
      await company.fill(payload.company);
      await this.page
        .getByRole("option", { name: payload.company })
        .first()
        .click();
    }

    if (payload.customer) {
      const customer = this.page.getByPlaceholder("Select customer");
      await customer.click();
      await customer.fill(payload.customer);
      await this.page
        .getByRole("option", { name: payload.customer })
        .first()
        .click();
    }
    await this.page.getByRole("button", { name: "Add Project" }).click();
    await expect(
      this.toastNotification("Project created successfully"),
    ).toBeVisible();

    // Search for it rather than waiting on the unfiltered list: the new row is
    // not always in the first page of results, and the list does not refetch on
    // its own once the dialog closes.
    await this.searchProject(payload.project_name);
    await expect(this.projectRow(payload.project_name)).toHaveCount(1);
  }
  /**
   * Get the list of project names currently displayed in the retainer public view.
   */
  async getProjectListInRetainerView() {
    // The saved-view list renders through the same grid as the default list, so
    // reuse the working row locator rather than the old table/td shape.
    return await this.getProjectList();
  }

  /**
   * Opens a view's row actions menu and reports which actions it offers.
   */
  async getViewRowActions(viewName) {
    await this.openViewMenu();
    const row = this.viewMenuItem(viewName);
    await row.waitFor({ state: "visible", timeout: scaleTimeout(15000) });
    await row.hover();
    await this.page.waitForTimeout(600);
    await this.viewRowMenuButton(viewName).click({ force: true });
    await this.page.waitForTimeout(1200);

    const actions = (await this.page.getByRole("menuitem").allTextContents())
      .map((text) => text.replace(/\n/g, "").trim())
      .filter((text) =>
        /^(Duplicate|Edit|Make Public|Make Private|Delete)$/.test(text),
      );

    return actions;
  }

  /**
   * Opens a saved view by its visible label from the views menu.
   */
  async openSavedView(viewName) {
    await this.openViewMenu();
    const view = this.viewMenuItem(viewName);
    await view.waitFor({ state: "visible", timeout: scaleTimeout(15000) });
    await view.click();
    await this.page
      .waitForLoadState("networkidle", { timeout: 5000 })
      .catch(() => {});
    await this.page.waitForTimeout(2500);
  }

  // --------------------------------------
  // Currency and the money columns
  // --------------------------------------

  /**
   * Opens the list with its state in the URL: `search` narrows it to a case's
   * projects, `currency` picks what it converts to, `columns` shows the listed
   * columns (by key) in that order.
   */
  async gotoList({ search, currency, columns } = {}) {
    const params = new URLSearchParams({ view: "list" });
    if (search) params.set("search", search);
    if (currency) params.set("currency", currency);
    if (columns) params.set("columnOrder", columns.join(","));
    await gotoWithRetry(this.page, `/next-pms/projects?${params}`);
    await this.projectsTable.waitFor({ timeout: scaleTimeout(30000) });
  }

  /** The list as the sidebar link opens it: no view, filter or currency in the URL. */
  async openFirstLoad() {
    await gotoWithRetry(this.page, "/next-pms/projects");
    await this.projectsTable.waitFor({ timeout: scaleTimeout(30000) });
  }

  rowOf(projectName) {
    return this.projectRow(projectName);
  }

  /** The cell of a project's row under a column header. */
  async cell(projectName, columnLabel) {
    const labels = await this.projectsTable
      .getByRole("columnheader")
      .allInnerTexts();
    const index = labels.findIndex((label) => label.trim() === columnLabel);
    if (index === -1) throw new Error(`No "${columnLabel}" column in the list`);
    return this.rowOf(projectName).getByRole("cell").nth(index);
  }

  /** The names of the listed projects, top to bottom. */
  async projectOrder() {
    return (await this.projectNames.allTextContents()).map((name) =>
      name.trim(),
    );
  }

  async chooseCurrency(code) {
    await this.currencySearchBar.click();
    await this.currencyOption(code).click();
  }

  async clearCurrency() {
    await this.currencyClearButton.click();
  }

  async openSortMenu() {
    await this.listMenu.openPanel("Sort");
  }

  async closeSortMenu() {
    await this.listMenu.close();
  }

  /** A field in the Sort panel; aria-checked when active, aria-disabled when it can't sort. */
  sortMenuOption(fieldLabel) {
    return this.listMenu.sortOption(fieldLabel);
  }

  /** The label of the active sort field. */
  async activeSort() {
    return this.listMenu.activeSort();
  }

  /** Returns to the default sort, Last Updated On. */
  async resetSort() {
    await this.listMenu.resetSort();
  }

  /** Header clicks cycle ascending, descending, then back to the default sort. */
  async clickHeader(label) {
    await this.columnHeader(label)
      .getByRole("button", { name: label, exact: true })
      .click();
  }
}
