import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { fn } from "storybook/test";
import NotificationToast from "./NotificationToast.vue";
import { NOTIFICATIONS } from "./NotificationTray.fixtures";

const meta = {
  title: "Components/NotificationTray/Toast",
  component: NotificationToast,
  tags: ["autodocs"],
  args: {
    notification: NOTIFICATIONS[0]!,
    onOpen: fn(),
    onViewAll: fn(),
    onCloseToast: fn(),
  },
} satisfies Meta<typeof NotificationToast>;

export default meta;
type Story = StoryObj<typeof meta>;

/** From a person: their avatar with the category badge. */
export const FromAPerson: Story = {};

/** From a scheduled job: the category icon. */
export const System: Story = {
  args: { notification: NOTIFICATIONS[4]! },
};
