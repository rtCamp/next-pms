import { scaleTimeout } from "../utils/timeouts";

/**
 * Drives the list tables' column controls on the Projects and Tasks lists
 * (frontend/src/components/ListTable): the toolbar's "More" menu, with its
 * "Columns" and "Sort" panels, and the menu a column header opens on right-click.
 *
 * Column layout and sort live in the URL (columnOrder, pinned, widths,
 * sortField, sortOrder), so nothing here carries over between tests.
 */
export class ListTableMenu {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;

    this.moreButton = page.getByRole("button", { name: "More", exact: true });
    this.moreMenu = page.getByRole("menu", { name: "More" });
    // Each panel is a role="menu" popover beside the More menu.
    this.columnsPanel = page.getByRole("menu", { name: "Columns" });
    this.sortPanel = page.getByRole("menu", { name: "Sort" });
  }

  // --------------------------------------
  // More menu
  // --------------------------------------

  /** Opens the More menu's "Columns" or "Sort" panel, unless it is already open. */
  async openPanel(name) {
    const panel = name === "Columns" ? this.columnsPanel : this.sortPanel;
    if (await panel.isVisible()) return panel;
    if (!(await this.moreMenu.isVisible())) await this.moreButton.click();
    await this.moreMenu.getByRole("menuitem", { name, exact: true }).click();
    await panel.waitFor({ state: "visible", timeout: scaleTimeout(10000) });
    return panel;
  }

  /** Closes the panel and the More menu: each Escape closes one popover. */
  async close() {
    for (let step = 0; step < 3; step++) {
      if (!(await this.moreMenu.isVisible())) return;
      await this.page.keyboard.press("Escape");
    }
  }

  // --------------------------------------
  // Columns panel
  // --------------------------------------

  /**
   * A column's checkbox item: aria-checked when shown, aria-disabled for a
   * required column. Shown columns come first, in display order.
   */
  columnOption(label) {
    return this.columnsPanel.getByRole("menuitemcheckbox", {
      name: label,
      exact: true,
    });
  }

  /** Shows or hides a column; does nothing when it is already that way. */
  async setColumnShown(label, shown) {
    await this.openPanel("Columns");
    const option = this.columnOption(label);
    const isShown = (await option.getAttribute("aria-checked")) === "true";
    if (isShown !== shown) await option.click();
    await this.close();
  }

  /** The columns in the layout, shown ones first, as the panel lists them. */
  async listColumns() {
    await this.openPanel("Columns");
    const labels = await this.columnsPanel
      .getByRole("menuitemcheckbox")
      .allInnerTexts();
    await this.close();
    return labels.map((label) => label.trim());
  }

  /** "Reset columns" shows only while the layout differs from the default. */
  async resetColumns() {
    await this.openPanel("Columns");
    await this.columnsPanel
      .getByRole("menuitem", { name: "Reset columns" })
      .click();
    await this.close();
  }

  // --------------------------------------
  // Sort panel
  // --------------------------------------

  /** A sort field's radio item: aria-checked when active, aria-disabled when it can't sort. */
  sortOption(label) {
    return this.sortPanel.getByRole("menuitemradio", {
      name: label,
      exact: true,
    });
  }

  /** Picks a sort field: a new field sorts descending first, picking it again flips it. */
  async sortBy(label) {
    await this.openPanel("Sort");
    await this.sortOption(label).click();
    await this.close();
  }

  /** The label of the active sort field, read from the Sort panel. */
  async activeSort() {
    await this.openPanel("Sort");
    const label = await this.sortPanel
      .getByRole("menuitemradio", { checked: true })
      .innerText();
    await this.close();
    return label.trim();
  }

  /**
   * Returns to the default sort. The item reads "Reset sort" when the list has
   * a default sort and "Remove sort" when it has none, and shows only while
   * the sort differs from it.
   */
  async resetSort() {
    await this.openPanel("Sort");
    await this.sortPanel
      .getByRole("menuitem", { name: /^(Reset|Remove) sort$/ })
      .click();
    await this.close();
  }

  // --------------------------------------
  // Column header menu
  // --------------------------------------

  /**
   * A column header by its exact label. Matching the label's own text rather
   * than the header's accessible name keeps "Project" from matching
   * "Project name", and ignores a header's "About ..." help button.
   */
  header(label) {
    return this.page
      .getByRole("columnheader")
      .filter({ has: this.page.getByText(label, { exact: true }) });
  }

  /** The visible column headers, left to right. */
  async headers() {
    return (await this.page.getByRole("columnheader").allInnerTexts()).map(
      (label) => label.trim(),
    );
  }

  /**
   * Opens a header's menu by right-clicking it, and returns one of its items:
   * Sort ascending, Sort descending, Remove sort, Pin column / Unpin column,
   * Reset width, Move left, Move right or Hide column. A disabled item prints
   * its reason under the label (e.g. "You can pin up to 3 columns"), so the
   * name is matched at the start only.
   */
  async headerMenuItem(label, action) {
    await this.header(label).click({ button: "right" });
    const item = this.page.getByRole("menuitem", {
      name: new RegExp(`^${action}`),
    });
    await item.waitFor({ state: "visible", timeout: scaleTimeout(10000) });
    return item;
  }

  /** Runs a header menu action, e.g. headerAction("Phase", "Pin column"). */
  async headerAction(label, action) {
    await (await this.headerMenuItem(label, action)).click();
  }
}
