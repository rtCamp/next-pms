import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { ConcreteComponent } from "vue";
import { fn } from "storybook/test";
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
  title: "Components/ListTable",
  component: ListTable,
  tags: ["autodocs"],
  args: {
    columns: COLUMNS,
    rows: ROWS,
    rowKey: (row: SampleRow) => row.id,
    label: "Sample",
    pinnedCount: 1,
    sort: { field: "name", order: "asc" },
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
            <span v-if="column.key === 'actions'" class="lucide-ellipsis size-4 text-ink-gray-5" aria-hidden="true" />
            <span v-else class="truncate text-base text-ink-gray-7">{{ row[column.key] }}</span>
          </template>
          <template #empty>
            <p class="py-10 text-center text-base text-ink-gray-5">Nothing here.</p>
          </template>
        </ListTable>
      </div>`,
  }),
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Meta<Args>>;

export const Default: Story = {};

export const WithRowActions: Story = {
  args: { columns: [...COLUMNS, ACTIONS_COLUMN] },
};

export const DraggedWidths: Story = {
  args: { widths: { name: 320, owner: 180 } },
};

export const Empty: Story = { args: { rows: [] } };

export const LoadingMore: Story = { args: { loadingMore: true } };
