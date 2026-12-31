import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import NotificationToast from "./NotificationToast.vue";
import { NOTIFICATIONS } from "./NotificationTray.fixtures";

const meta = {
  title: "Components/NotificationTray/Toast/Interactions",
  component: NotificationToast,
  tags: ["interaction"],
  args: {
    notification: NOTIFICATIONS[0]!,
    onOpen: fn(),
    onViewAll: fn(),
    onCloseToast: fn(),
  },
} satisfies Meta<typeof NotificationToast>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Open and View all close the toast after acting; Dismiss only closes it. */
export const Actions: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("img", { name: "Arjun Pillai" }),
    ).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "Open" }));
    await expect(args.onOpen).toHaveBeenCalledWith(NOTIFICATIONS[0]);
    await expect(args.onCloseToast).toHaveBeenCalledTimes(1);

    await userEvent.click(canvas.getByRole("button", { name: "View all" }));
    await expect(args.onViewAll).toHaveBeenCalledTimes(1);

    await userEvent.click(canvas.getByRole("button", { name: "Dismiss" }));
    await expect(args.onCloseToast).toHaveBeenCalledTimes(3);
  },
};
