import { scaleTimeout } from "../utils/timeouts";
import { ListTableMenu } from "./listTableMenu";

/**
 * Drives the "Columns" panel of the More menu on the Projects and Tasks lists.
 *
 * The panel lists every column as a checkbox item, shown ones first; ticking
 * one adds it at the end of the layout. The layout lives in the URL
 * (columnOrder), so every method here is safe to call on either state.
 */
export class ColumnSettings {
  /**
   * @param {import('@playwright/test').Page} page - Playwright page instance.
   */
  constructor(page) {
    this.page = page;
    this.menu = new ListTableMenu(page);
    this.panel = this.menu.columnsPanel;
  }

  header(name) {
    return this.menu.header(name);
  }

  async isColumnVisible(name) {
    return (await this.header(name).count()) > 0;
  }

  async open() {
    await this.menu.openPanel("Columns");
  }

  async close() {
    await this.menu.close();
  }

  /** Lists the columns the panel offers, shown ones first in display order. */
  async listColumns() {
    return this.menu.listColumns();
  }

  async addColumn(name) {
    await this.menu.setColumnShown(name, true);
    await this.header(name)
      .first()
      .waitFor({ state: "visible", timeout: scaleTimeout(15000) });
  }

  async removeColumn(name) {
    await this.menu.setColumnShown(name, false);
    await this.header(name)
      .first()
      .waitFor({ state: "hidden", timeout: scaleTimeout(15000) });
  }

  /** "Reset columns" returns to the default layout; it shows only while the layout differs. */
  async reset() {
    await this.menu.resetColumns();
  }

  /**
   * Adds the column only when it is missing, and reports whether it did.
   * Pass that result to removeColumn in cleanup to leave the layout as found.
   */
  async ensureColumnVisible(name) {
    if (await this.isColumnVisible(name)) return false;

    await this.addColumn(name);

    return true;
  }
}
