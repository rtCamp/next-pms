import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { fn } from "storybook/test";
import NotificationTray from "./NotificationTray.vue";
import {
  ALL_NOTIFICATIONS,
  NOW,
  renderTray,
  TRAY_HELP,
} from "./NotificationTray.fixtures";

const meta = {
  title: "Components/NotificationTray",
  component: NotificationTray,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    // Fixed, modal panels: inline on the docs page they stack and lock scrolling.
    docs: { story: { inline: false, height: "800px" } },
  },
  args: {
    open: false,
    notifications: ALL_NOTIFICATIONS,
    now: NOW,
    offsetClass: "left-60",
    "onUpdate:open": fn(),
    "onUpdate:tab": fn(),
    "onUpdate:category": fn(),
    onMarkAllRead: fn(),
    onOpen: fn(),
    onMarkRead: fn(),
    onToggleRead: fn(),
    onLoadMore: fn(),
  },
  argTypes: {
    tab: { control: "inline-radio", options: ["all", "unread"] },
    category: {
      control: "select",
      options: [
        "",
        "mentions",
        "timesheets",
        "leave",
        "risks",
        "projects",
        "feedback",
        "growth",
        "reports",
      ],
    },
    offsetClass: {
      control: "select",
      options: ["left-0", "left-12", "left-60"],
    },
  },
  render: renderTray,
} satisfies Meta<typeof NotificationTray>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

/** All: read and unread, grouped by day, with repeats on one page collapsed into one row. */
export const Open: Story = { args: { open: true } };

export const Unread: Story = { args: { open: true, tab: "unread" } };

export const FilteredByCategory: Story = {
  args: { open: true, category: "mentions" },
};

export const Loading: Story = {
  args: { open: true, notifications: [], loading: true },
};

export const Empty: Story = { args: { open: true, notifications: [] } };

/** Unread with nothing unread. */
export const AllCaughtUp: Story = {
  args: {
    open: true,
    tab: "unread",
    notifications: ALL_NOTIFICATIONS.map((n) => ({ ...n, read: true })),
  },
};

export const NoUnreadInCategory: Story = {
  args: { open: true, tab: "unread", category: "reports" },
};

export const CollapsedSidebar: Story = {
  args: { open: true, offsetClass: "left-12" },
};

/** An info card after the title. */
export const WithHelp: Story = { args: { open: true, help: TRAY_HELP } };
