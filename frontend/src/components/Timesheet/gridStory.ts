import type { Decorator } from "@storybook/vue3-vite";
import { List } from "frappe-ui/list";
import { GRID_COLUMNS } from "./constants";

/** Renders a story inside the grid's `List`, which gives the rows their columns. */
export const inGrid: Decorator = () => ({
  components: { List },
  setup: () => ({ columns: GRID_COLUMNS }),
  template: `<List :columns="columns" divider="none" aria-label="Timesheet"><story /></List>`,
});
