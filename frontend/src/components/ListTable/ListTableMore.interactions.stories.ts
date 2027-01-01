import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, screen, userEvent, within } from "storybook/test";
import ListTableMore from "./ListTableMore.vue";
import { COLUMN_OPTIONS, SORT_FIELDS } from "./ListTable.fixtures";

const meta = {
  title: "Components/ListTableMore/Interactions",
  component: ListTableMore,
  tags: ["interaction"],
  args: {
    columns: COLUMN_OPTIONS,
    columnsResettable: true,
    sortFields: SORT_FIELDS,
    sort: { field: "name", order: "asc" },
    defaultSort: { field: "modified", order: "desc" },
    onToggleColumn: fn(),
    onReorderColumn: fn(),
    onResetColumns: fn(),
    "onUpdate:sort": fn(),
  },
  render: (args) => ({
    components: { ListTableMore },
    setup: () => ({ args }),
    template: `<div class="flex justify-end"><ListTableMore v-bind="args" /></div>`,
  }),
} satisfies Meta<typeof ListTableMore>;

export default meta;
type Story = StoryObj<typeof meta>;

async function openPanel(canvasElement: HTMLElement, name: string) {
  await userEvent.click(
    within(canvasElement).getByRole("button", { name: "More" }),
  );
  await userEvent.click(await screen.findByRole("menuitem", { name }));
  return screen.findByRole("menu", { name });
}

export const ColumnsShowsAndResets: Story = {
  play: async ({ canvasElement, args }) => {
    const panel = await openPanel(canvasElement, "Columns");
    const hours = within(panel).getByRole("menuitemcheckbox", {
      name: /Hours/,
    });
    await expect(hours).toHaveAttribute("aria-checked", "false");
    await userEvent.click(hours);
    await expect(args.onToggleColumn).toHaveBeenCalledWith("hours");

    await expect(
      within(panel).getByRole("menuitemcheckbox", { name: /Name/ }),
    ).toHaveAttribute("aria-disabled", "true");

    await userEvent.click(
      within(panel).getByRole("menuitem", { name: "Reset columns" }),
    );
    await expect(args.onResetColumns).toHaveBeenCalled();
  },
};

export const SortPicksAndResets: Story = {
  play: async ({ canvasElement, args }) => {
    const panel = await openPanel(canvasElement, "Sort");
    await userEvent.click(
      within(panel).getByRole("menuitemradio", { name: /Owner/ }),
    );
    // A new field starts descending.
    await expect(args["onUpdate:sort"]).toHaveBeenLastCalledWith({
      field: "owner",
      order: "desc",
    });

    await userEvent.click(
      within(panel).getByRole("menuitem", { name: "Reset sort" }),
    );
    await expect(args["onUpdate:sort"]).toHaveBeenLastCalledWith({
      field: "modified",
      order: "desc",
    });
  },
};
