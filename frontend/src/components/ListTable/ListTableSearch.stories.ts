import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { useArgs } from "storybook/preview-api";
import ListTableSearch from "./ListTableSearch.vue";

const meta = {
  title: "Components/ListTableSearch",
  component: ListTableSearch,
  tags: ["autodocs"],
  args: { label: "Project name", modelValue: "", operator: "like" },
  render: (args) => {
    const [, updateArgs] = useArgs();
    // `updateArgs` syncs Controls; story tests only see the args write.
    const update = (next: Partial<typeof args>) => {
      Object.assign(args, next);
      updateArgs(next);
    };
    return {
      components: { ListTableSearch },
      setup: () => ({ args, update }),
      template: `<ListTableSearch :label="args.label" :model-value="args.modelValue" :operator="args.operator" @update:model-value="update({ modelValue: $event })" @update:operator="update({ operator: $event })" />`,
    };
  },
} satisfies Meta<typeof ListTableSearch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Like: Story = {};

export const EqualsWithText: Story = {
  args: { modelValue: "Atlas Portal", operator: "equals" },
};
