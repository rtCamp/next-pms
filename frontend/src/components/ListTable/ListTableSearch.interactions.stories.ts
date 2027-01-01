import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { useArgs } from "storybook/preview-api";
import { expect, userEvent, within } from "storybook/test";
import ListTableSearch from "./ListTableSearch.vue";

const meta = {
  title: "Components/ListTableSearch/Interactions",
  component: ListTableSearch,
  tags: ["interaction"],
  args: { label: "Subject", modelValue: "", operator: "like" },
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
      template: `
      <div>
        <ListTableSearch :label="args.label" :model-value="args.modelValue" :operator="args.operator" @update:model-value="update({ modelValue: $event })" @update:operator="update({ operator: $event })" />
        <output data-testid="state">{{ args.operator }}:{{ args.modelValue }}</output>
      </div>`,
    };
  },
} satisfies Meta<typeof ListTableSearch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TypesAndTogglesMatch: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(
      canvas.getByRole("searchbox", { name: "Subject" }),
      "Atlas",
    );
    await expect(canvas.getByTestId("state")).toHaveTextContent("like:Atlas");

    const toggle = canvas.getByRole("button", { name: "Match: Like" });
    await userEvent.click(toggle);
    await expect(
      canvas.getByRole("button", { name: "Match: Equals" }),
    ).toBeInTheDocument();
    await expect(canvas.getByTestId("state")).toHaveTextContent("equals:Atlas");
  },
};
