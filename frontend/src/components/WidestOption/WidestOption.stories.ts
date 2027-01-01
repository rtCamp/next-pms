import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { ref, type ConcreteComponent } from "vue";
import { Select } from "frappe-ui";
import WidestOptionGeneric from "./WidestOption.vue";
import type { WidestOptionProps } from "./types";

const OPTIONS = [
  { label: "All phases", value: "" },
  { label: "Kick Off", value: "Kick Off" },
  { label: "Delivery Prep", value: "Delivery Prep" },
  { label: "Close Out", value: "Close Out" },
];

const WidestOption = WidestOptionGeneric as unknown as ConcreteComponent;

const meta = {
  title: "Components/WidestOption",
  component: WidestOption,
  tags: ["autodocs"],
  args: { values: [null, ...OPTIONS.map(({ value }) => value || null)] },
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

export const Default: Story = {};
