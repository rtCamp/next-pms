import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { ConcreteComponent } from "vue";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import ListTableGeneric from "./ListTable.vue";
import {
  ACTIONS_COLUMN,
  COLUMNS,
  ROWS,
  type SampleRow,
} from "./ListTable.fixtures";
import type { ListTableProps, ListTableSortOrder } from "./types";

// Storybook can't type a generic component's props, so the story args are spelled out.
type Args = ListTableProps<SampleRow> & {
  onSortClick: (column: unknown) => void;
  onSetSort: (field: string, order: ListTableSortOrder | null) => void;
  onTogglePin: (key: string) => void;
  onMove: (key: string, step: number) => void;
  onHide: (key: string) => void;
  onResize: (key: string, width: number | null) => void;
  onReorder: (key: string, target: string) => void;
};

const ListTable = ListTableGeneric as unknown as ConcreteComponent;

const meta = {
  title: "Components/ListTable/Interactions",
  component: ListTable,
  tags: ["interaction"],
  args: {
    columns: COLUMNS,
    rows: ROWS,
    rowKey: (row: SampleRow) => row.id,
    label: "Sample",
    pinnedCount: 1,
    sort: null,
    onSortClick: fn(),
    onSetSort: fn(),
    onTogglePin: fn(),
    onMove: fn(),
    onHide: fn(),
    onResize: fn(),
    onReorder: fn(),
  },
  render: (args) => ({
    components: { ListTable },
    setup: () => ({ args }),
    template: `
      <div class="flex h-80 flex-col">
        <ListTable v-bind="args">
          <template #cell="{ row, column }">
            <button v-if="column.key === 'actions'" type="button" class="text-base">Act on {{ row.name }}</button>
            <span v-else class="truncate text-base">{{ row[column.key] }}</span>
          </template>
        </ListTable>
      </div>`,
  }),
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Meta<Args>>;

const header = (canvasElement: HTMLElement, label: string) =>
  within(canvasElement)
    .getAllByRole("columnheader")
    .find((cell) => cell.textContent?.includes(label))!;

export const HeaderClickAsksForSort: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(header(canvasElement, "Owner")).getByRole("button", {
        name: "Owner",
      }),
    );
    await expect(args.onSortClick).toHaveBeenCalledWith(
      expect.objectContaining({ key: "owner" }),
    );
  },
};

export const SortedHeaderAnnouncesOrder: Story = {
  args: { sort: { field: "status", order: "desc" } },
  play: async ({ canvasElement }) => {
    await expect(header(canvasElement, "Status")).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    await expect(header(canvasElement, "Name")).toHaveAttribute(
      "aria-sort",
      "none",
    );
  },
};

export const ColumnMenuHidesAndPins: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.pointer({
      keys: "[MouseRight]",
      target: header(canvasElement, "Status"),
    });
    await userEvent.click(
      await screen.findByRole("menuitem", { name: /Pin column/ }),
    );
    await expect(args.onTogglePin).toHaveBeenCalledWith("status");

    await userEvent.pointer({
      keys: "[MouseRight]",
      target: header(canvasElement, "Status"),
    });
    await userEvent.click(
      await screen.findByRole("menuitem", { name: /Hide column/ }),
    );
    await expect(args.onHide).toHaveBeenCalledWith("status");
  },
};

export const RequiredColumnCantBeHidden: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.pointer({
      keys: "[MouseRight]",
      target: header(canvasElement, "Name"),
    });
    const hide = await screen.findByRole("menuitem", { name: /Hide column/ });
    await expect(hide).toHaveAttribute("data-disabled");
    await userEvent.keyboard("{Escape}");
  },
};

export const RowActionsHeaderMatchesCells: Story = {
  args: { columns: [...COLUMNS, ACTIONS_COLUMN] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("columnheader", { name: "Row actions" }),
    ).toBeInTheDocument();
    // Each row is its own grid, so the actions column lines up only if the header
    // takes the cells' width.
    await waitFor(() => {
      const headerCell = canvas.getByRole("columnheader", {
        name: "Row actions",
      });
      const cell = canvas
        .getByRole("button", { name: `Act on ${ROWS[0]!.name}` })
        .closest("[role=cell]")!;
      expect(Math.round(headerCell.getBoundingClientRect().left)).toBe(
        Math.round(cell.getBoundingClientRect().left),
      );
    });
  },
};
