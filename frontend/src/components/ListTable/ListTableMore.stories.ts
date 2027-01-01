import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { fn } from "storybook/test";
import ListTableMore from "./ListTableMore.vue";
import { COLUMN_OPTIONS, SORT_FIELDS } from "./ListTable.fixtures";

const meta = {
  title: "Components/ListTableMore",
  component: ListTableMore,
  tags: ["autodocs"],
  args: {
    columns: COLUMN_OPTIONS,
    columnsResettable: false,
    sortFields: SORT_FIELDS,
    sort: { field: "modified", order: "desc" },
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

export const Default: Story = {};

export const ChangedLayout: Story = {
  args: { columnsResettable: true, sort: { field: "name", order: "asc" } },
};
