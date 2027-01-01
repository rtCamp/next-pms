import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import NotificationTray from "./NotificationTray.vue";
import {
  ALL_NOTIFICATIONS,
  NOW,
  renderTray,
  TRAY_HELP,
} from "./NotificationTray.fixtures";

const meta = {
  title: "Components/NotificationTray/Interactions",
  component: NotificationTray,
  tags: ["interaction"],
  parameters: { layout: "fullscreen" },
  args: {
    open: true,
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
  render: renderTray,
} satisfies Meta<typeof NotificationTray>;

export default meta;
type Story = StoryObj<typeof meta>;

async function findTray() {
  const tray = await screen.findByRole("dialog", { name: "Notifications" });
  await waitFor(() => expect(tray).toBeVisible());
  return tray;
}

/** The row (its link or button) whose text includes `text`. */
function row(tray: HTMLElement, text: string | RegExp) {
  return within(tray).getByRole("link", { name: text });
}

export const OpenAndClose: Story = {
  args: { open: false },
  play: async ({ canvasElement, args }) => {
    await expect(screen.queryByRole("dialog")).toBeNull();

    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Notifications" }),
    );
    const tray = await findTray();

    await userEvent.click(
      within(tray).getByRole("button", { name: "Close notifications tray" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await expect(args["onUpdate:open"]).toHaveBeenLastCalledWith(false);
  },
};

export const EscapeCloses: Story = {
  play: async ({ args }) => {
    await findTray();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await expect(args["onUpdate:open"]).toHaveBeenLastCalledWith(false);
  },
};

/** All keeps read notifications, grouped under Today, Yesterday, Earlier this week and Older. */
export const GroupsByDay: Story = {
  play: async () => {
    const tray = await findTray();
    const headings = within(tray)
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent?.trim());
    await expect(headings).toEqual([
      "Today",
      "Yesterday",
      "Earlier this week",
      "Older",
    ]);
    const today = within(tray).getByRole("region", { name: "Today" });
    await expect(within(today).getByText("4h")).toBeVisible();
    // A read notification stays, without the unread marker.
    await expect(row(tray, /PM Report Ready/)).not.toHaveTextContent("Unread");
    await expect(row(tray, /confirm the launch date/)).toHaveTextContent(
      "Unread",
    );
  },
};

/** Three feedback notifications on one page, on one day, are one row with a count. */
export const CollapsesRepeats: Story = {
  play: async ({ args }) => {
    const tray = await findTray();
    const feedback = within(tray).getAllByRole("link", {
      name: /Client feedback available/,
    });
    await expect(feedback).toHaveLength(1);
    await expect(feedback[0]).toHaveTextContent("· 3");

    await userEvent.click(feedback[0]!);
    const opened = (args.onOpen as ReturnType<typeof fn>).mock.calls[0]![0];
    await expect(opened.entries.map((e: { id: string }) => e.id)).toEqual([
      "n7",
      "n8",
      "n9",
    ]);
    await waitFor(() => expect(feedback[0]).not.toHaveTextContent("Unread"));
  },
};

/** Unread shows the unread count and only unread notifications. */
export const UnreadTab: Story = {
  play: async ({ args }) => {
    const tray = await findTray();
    const unreadTab = within(tray).getByRole("radio", { name: /Unread/ });
    await expect(unreadTab).toHaveTextContent("10");
    await userEvent.click(unreadTab);
    await expect(args["onUpdate:tab"]).toHaveBeenLastCalledWith("unread");
    await waitFor(() =>
      expect(
        within(tray).queryByRole("link", { name: /PM Report/ }),
      ).toBeNull(),
    );
    await expect(row(tray, /confirm the launch date/)).toBeVisible();
  },
};

/** The hover button marks a row read or unread without opening it. */
export const ToggleRead: Story = {
  play: async ({ args }) => {
    const tray = await findTray();
    const item = row(tray, /Risk raised on UIP Raven Checkout/);
    const container = item.parentElement!;
    // The button shows on hover or focus; story tests can't hover for real, so focus the row.
    item.focus();
    await userEvent.click(
      within(container).getByRole("button", { name: "Mark as read" }),
    );
    await expect(args.onToggleRead).toHaveBeenCalledTimes(1);
    await expect(args.onOpen).not.toHaveBeenCalled();
    await waitFor(() => expect(item).not.toHaveTextContent("Unread"));
    await expect(
      within(tray).getByRole("radio", { name: /Unread/ }),
    ).toHaveTextContent("8");

    await userEvent.click(
      within(container).getByRole("button", { name: "Mark as unread" }),
    );
    await waitFor(() => expect(item).toHaveTextContent("Unread"));
  },
};

/** The category filter combines with the tabs; an empty result offers to show everything. */
export const FilterByCategory: Story = {
  play: async ({ args }) => {
    const tray = await findTray();
    await userEvent.click(
      within(tray).getByRole("button", { name: /All categories/ }),
    );
    await userEvent.click(
      await screen.findByRole("menuitem", { name: /Mentions/ }),
    );
    await expect(args["onUpdate:category"]).toHaveBeenLastCalledWith(
      "mentions",
    );
    await waitFor(() =>
      expect(within(tray).getAllByRole("link")).toHaveLength(3),
    );

    await userEvent.click(
      within(tray).getByRole("button", { name: /Mentions/ }),
    );
    await userEvent.click(
      await screen.findByRole("menuitem", { name: /Reports/ }),
    );
    await userEvent.click(within(tray).getByRole("radio", { name: /Unread/ }));
    await waitFor(() =>
      expect(within(tray).getByText("No unread reports")).toBeVisible(),
    );
    await userEvent.click(
      within(tray).getByRole("button", { name: "Show all notifications" }),
    );
    await expect(args["onUpdate:tab"]).toHaveBeenLastCalledWith("all");
    await expect(args["onUpdate:category"]).toHaveBeenLastCalledWith("");
    await waitFor(() =>
      expect(within(tray).getAllByRole("link").length).toBeGreaterThan(3),
    );
  },
};

export const AllCaughtUp: Story = {
  args: {
    tab: "unread",
    notifications: ALL_NOTIFICATIONS.map((n) => ({ ...n, read: true })),
  },
  play: async () => {
    const tray = await findTray();
    await expect(within(tray).getByText("You're all caught up")).toBeVisible();
    await expect(
      within(tray).getByRole("button", { name: "Mark all as read" }),
    ).toBeDisabled();
  },
};

export const NoMentionsYet: Story = {
  args: {
    category: "mentions",
    notifications: ALL_NOTIFICATIONS.filter((n) => n.category !== "mentions"),
  },
  play: async () => {
    const tray = await findTray();
    await expect(within(tray).getByText("No mentions yet")).toBeVisible();
    await expect(
      within(tray).getByRole("button", { name: "Show all notifications" }),
    ).toBeVisible();
  },
};

/** Load older appends the next page, then goes away. */
export const LoadOlder: Story = {
  play: async ({ args }) => {
    const tray = await findTray();
    await expect(within(tray).getByText("18 of 20 loaded")).toBeVisible();
    await userEvent.click(
      within(tray).getByRole("button", { name: "Load older notifications" }),
    );
    await expect(args.onLoadMore).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(row(tray, /Growth initiative update/)).toBeVisible(),
    );
    await expect(
      within(tray).queryByRole("button", { name: "Load older notifications" }),
    ).toBeNull();
  },
};

/** A person's notification shows their avatar; a scheduled job's shows an icon; Desk-only links say so. */
export const SendersAndLinks: Story = {
  play: async () => {
    const tray = await findTray();
    const mention = row(tray, /confirm the launch date/);
    await expect(
      within(mention).getByRole("img", { name: "Arjun Pillai" }),
    ).toBeVisible();
    await expect(mention).toHaveAttribute(
      "href",
      "/next-pms/projects/PROJ-0933?tab=notes&note=PN-0412",
    );
    await expect(
      within(row(tray, /PM Report Ready/)).queryByRole("img"),
    ).toBeNull();
    const leave = within(tray).getAllByRole("link", { name: /Leave request/ });
    await expect(leave[0]).toHaveTextContent("Opens in Desk");
    await expect(mention).not.toHaveTextContent("Opens in Desk");
  },
};

export const ClickNotification: Story = {
  play: async ({ args }) => {
    const tray = await findTray();
    const url = window.location.href;
    await userEvent.click(row(tray, /Timesheet waiting for review/));
    await expect(args.onOpen).toHaveBeenCalledTimes(1);
    await expect(window.location.href).toBe(url);
  },
};

export const MarkAllRead: Story = {
  play: async ({ args }) => {
    const tray = await findTray();
    await userEvent.click(
      within(tray).getByRole("button", { name: "Mark all as read" }),
    );
    await expect(args.onMarkAllRead).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(within(tray).queryAllByText("Unread:")).toHaveLength(0),
    );
  },
};

export const ShowsHelp: Story = {
  args: { help: TRAY_HELP },
  play: async () => {
    const tray = await findTray();
    await userEvent.hover(
      within(tray).getByRole("button", { name: "About Notifications" }),
    );
    await waitFor(() =>
      expect(
        screen.getByText("Mentions, updates and reviews, newest first."),
      ).toBeVisible(),
    );
  },
};
