import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { ref, type ConcreteComponent } from "vue";
import { Select } from "frappe-ui";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import WidestOptionGeneric from "./WidestOption.vue";
import type { WidestOptionProps } from "./types";

const OPTIONS = [
  { label: "All phases", value: "" },
  { label: "Kick Off", value: "Kick Off" },
  { label: "A much longer phase name", value: "Long" },
];

const WidestOption = WidestOptionGeneric as unknown as ConcreteComponent;

const meta = {
  title: "Components/WidestOption/Interactions",
  component: WidestOption,
  tags: ["interaction"],
  args: { values: [null, "Kick Off", "Long"] },
  render: (args) => ({
    components: { WidestOption, Select },
    setup: () => ({ args, phase: ref<string | null>(null), OPTIONS }),
    template: `
      <WidestOption :values="args.values">
        <Select v-model="phase" class="w-full" :options="OPTIONS" placeholder="Phase" aria-label="Phase" />
        <template #sizer="{ value }">
          <Select :model-value="value" :options="OPTIONS" placeholder="Phase" aria-label="Phase" />
        </template>
      </WidestOption>`,
  }),
} satisfies Meta<WidestOptionProps<string | null>>;

export default meta;
type Story = StoryObj<Meta<WidestOptionProps<string | null>>>;

export const KeepsItsWidthAcrossValues: Story = {
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("combobox", {
      name: "Phase",
    });
    const before = trigger.getBoundingClientRect().width;
    await userEvent.click(trigger);
    await userEvent.click(
      await screen.findByRole("option", { name: "Kick Off" }),
    );
    await waitFor(() => expect(trigger).toHaveTextContent("Kick Off"));
    await expect(trigger.getBoundingClientRect().width).toBe(before);
  },
};
