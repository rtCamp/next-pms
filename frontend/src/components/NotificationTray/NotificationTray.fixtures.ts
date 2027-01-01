import { computed, ref } from "vue";
import type { Args } from "@storybook/vue3-vite";
import { Button, dayjs } from "frappe-ui";
import { useArgs } from "storybook/preview-api";
import type { FieldHelp } from "@/components/InfoHoverCard";
import NotificationTray from "./NotificationTray.vue";
import type {
  NotificationCategory,
  NotificationEntry,
  NotificationRow,
  NotificationTab,
} from "./types";

/** The stories' current time, so day groups and time labels don't move. */
export const NOW = "2026-09-02T10:00:00";

const at = (daysAgo: number, hoursAgo = 0, minutesAgo = 0) =>
  dayjs(NOW)
    .subtract(daysAgo, "day")
    .subtract(hoursAgo, "hour")
    .subtract(minutesAgo, "minute")
    .format("YYYY-MM-DD HH:mm:ss");

const ARJUN = { name: "Arjun Pillai" };
const KABIR = { name: "Kabir Nair" };

/** The first page: 18 notifications across four day groups. */
export const NOTIFICATIONS: NotificationEntry[] = [
  {
    id: "n1",
    category: "mentions",
    title: "Arjun Pillai mentioned you",
    text: 'in a note on UIP Atlas Portal Redesign: "@Priya can you confirm the launch date?"',
    createdAt: at(0, 0, 12),
    sender: ARJUN,
    href: "/next-pms/projects/PROJ-0933?tab=notes&note=PN-0412",
    threadKey: "/next-pms/projects/PROJ-0933?tab=notes&note=PN-0412",
  },
  {
    id: "n2",
    category: "timesheets",
    title: "Timesheet waiting for review",
    text: "Meera Kulkarni sent her week of Aug 31 for approval.",
    createdAt: at(0, 1),
    sender: { name: "Meera Kulkarni" },
    href: "/next-pms/timesheet/team",
    threadKey: "/next-pms/timesheet/team",
  },
  {
    id: "n3",
    category: "risks",
    title: "Risk raised on UIP Raven Checkout",
    text: "Payment gateway sandbox is down; QA is blocked.",
    createdAt: at(0, 2),
    sender: KABIR,
    href: "/next-pms/projects/PROJ-0951?tab=risks&risk=RISK-0087",
    threadKey: "/next-pms/projects/PROJ-0951?tab=risks&risk=RISK-0087",
  },
  {
    id: "n4",
    category: "risks",
    title: "Risk raised on UIP Raven Checkout",
    text: "Risk updated: impact raised to High.",
    createdAt: at(0, 3),
    sender: KABIR,
    href: "/next-pms/projects/PROJ-0951?tab=risks&risk=RISK-0087",
    threadKey: "/next-pms/projects/PROJ-0951?tab=risks&risk=RISK-0087",
  },
  {
    id: "n5",
    category: "reports",
    title: "PM Report Ready: UIP Atlas Portal Redesign",
    text: "PM report for UIP Atlas Portal Redesign has been generated successfully.",
    createdAt: at(0, 4),
    read: true,
    href: "/next-pms/projects/PROJ-0933?tab=reports",
    threadKey: "/next-pms/projects/PROJ-0933?tab=reports",
  },
  {
    id: "n6",
    category: "leave",
    title: "Leave request",
    text: "Aditya Saxena requested leave from 08/09/2026 to 10/09/2026",
    createdAt: at(1, 2),
    sender: { name: "Aditya Saxena" },
    href: "/desk/leave-application/HR-LAP-0311",
    opensInDesk: true,
    threadKey: "Leave Application/HR-LAP-0311",
  },
  ...["31/08/2026", "15/08/2026", "31/07/2026"].map(
    (date, index): NotificationEntry => ({
      id: `n${7 + index}`,
      category: "feedback",
      title: "Client feedback available",
      text: `${date} client feedback received for UIP Atlas Portal Redesign`,
      createdAt: at(1, 3 + index),
      read: index === 2,
      href: "/next-pms/projects/PROJ-0933?tab=feedback",
      threadKey: "/next-pms/projects/PROJ-0933?tab=feedback",
    }),
  ),
  {
    id: "n10",
    category: "projects",
    title: "Project health update",
    text: "Project health for UIP Harbor Support Retainer is now Amber",
    createdAt: at(1, 6),
    sender: { name: "Ishita Banerjee" },
    read: true,
    href: "/next-pms/projects/PROJ-0951",
    threadKey: "/next-pms/projects/PROJ-0951",
  },
  {
    id: "n11",
    category: "mentions",
    title: "You got a Notes mention",
    text: "Diya Sharma mentioned you in Weekly status note from UIP Raven Checkout Revamp project",
    createdAt: at(3),
    sender: { name: "Diya Sharma" },
    read: true,
    href: "/next-pms/projects/PROJ-0940?tab=notes&note=PSU-0219",
    threadKey: "/next-pms/projects/PROJ-0940?tab=notes&note=PSU-0219",
  },
  {
    id: "n12",
    category: "growth",
    title: "Growth initiative assigned",
    text: 'Neel Chawla assigned you the growth initiative "Upsell managed hosting" in UIP Atlas Portal Redesign',
    createdAt: at(3, 1),
    sender: { name: "Neel Chawla" },
    href: "/next-pms/projects/PROJ-0933?tab=growth&growth=GI-0044",
    threadKey: "/next-pms/projects/PROJ-0933?tab=growth&growth=GI-0044",
  },
  {
    id: "n13",
    category: "timesheets",
    title: "Timesheets to review",
    text: "You have 3 timesheets to review between 24/08/2026 and 30/08/2026",
    createdAt: at(4),
    read: true,
    href: "/next-pms/timesheet/team?week=2026-08-24",
    threadKey: "/next-pms/timesheet/team?week=2026-08-24",
  },
  {
    id: "n14",
    category: "projects",
    title: "UIP Harbor Support Retainer",
    text: "You have Ai-generated allocations that need to be reviewed.",
    createdAt: at(5),
    href: "/next-pms/allocations/project?search=UIP+Harbor+Support+Retainer",
    threadKey:
      "/next-pms/allocations/project?search=UIP+Harbor+Support+Retainer",
  },
  {
    id: "n15",
    category: "leave",
    title: "Leave request",
    text: "Nisha Varma requested leave from 01/09/2026 to 01/09/2026",
    createdAt: at(8),
    sender: { name: "Nisha Varma" },
    read: true,
    href: "/desk/leave-application/HR-LAP-0298",
    opensInDesk: true,
    threadKey: "Leave Application/HR-LAP-0298",
  },
  {
    id: "n16",
    category: "risks",
    title: "Risk update",
    text: "Kunal Joshi updated the risk status to Closed in UIP Atlas Portal",
    createdAt: at(9),
    sender: { name: "Kunal Joshi" },
    read: true,
    href: "/next-pms/projects/PROJ-0933?tab=risks&risk=RISK-0079",
    threadKey: "/next-pms/projects/PROJ-0933?tab=risks&risk=RISK-0079",
  },
  {
    id: "n17",
    title: "A task was assigned to you",
    text: "Update the staging hosting runbook.",
    createdAt: at(12),
    read: true,
    href: "/desk/todo/TD-0042",
    opensInDesk: true,
    threadKey: "ToDo/TD-0042",
  },
  {
    id: "n18",
    category: "mentions",
    title: "You got a Notes mention",
    text: "Arjun Pillai mentioned you in Kick-off note from UIP Harbor Support Retainer project",
    createdAt: at(14),
    sender: ARJUN,
    read: true,
    href: "/next-pms/projects/PROJ-0951?tab=notes&note=PN-0388",
    threadKey: "/next-pms/projects/PROJ-0951?tab=notes&note=PN-0388",
  },
];

/** The second page, after Load older. */
export const OLDER_NOTIFICATIONS: NotificationEntry[] = [
  {
    id: "n19",
    category: "timesheets",
    title: "Timesheets to review",
    text: "You have 1 timesheet to review between 10/08/2026 and 16/08/2026",
    createdAt: at(18),
    href: "/next-pms/timesheet/team?week=2026-08-10",
    threadKey: "/next-pms/timesheet/team?week=2026-08-10",
  },
  {
    id: "n20",
    category: "growth",
    title: "Growth initiative update",
    text: "Neel Chawla updated the growth initiative status to Won in UIP Atlas Portal Redesign",
    createdAt: at(28),
    sender: { name: "Neel Chawla" },
    read: true,
    href: "/next-pms/projects/PROJ-0933?tab=growth&growth=GI-0031",
    threadKey: "/next-pms/projects/PROJ-0933?tab=growth&growth=GI-0031",
  },
];

export const ALL_NOTIFICATIONS = [...NOTIFICATIONS, ...OLDER_NOTIFICATIONS];

/** What the server returns for a tab and category, as the shell's composable asks for them. */
export function filterNotifications(
  notifications: NotificationEntry[],
  tab: NotificationTab,
  category: NotificationCategory | "",
) {
  return notifications.filter(
    (n) => (tab === "all" || !n.read) && (!category || n.category === category),
  );
}

export const unreadCount = (notifications: NotificationEntry[]) =>
  notifications.filter((n) => !n.read).length;

export const TRAY_HELP: FieldHelp = {
  title: "Notifications",
  summary: "Mentions, updates and reviews, newest first.",
  details: ["Read notifications stay under All."],
};

/** The stories' page size, so the 20 sample notifications need Load older. */
export const DEMO_PAGE_SIZE = 18;

/**
 * Renders the tray beside a sidebar stub, standing in for the shell's composable: `args.notifications`
 * is every notification on the server, filtered by the tab and category and loaded a page at a time,
 * and reading or unreading a row changes it.
 */
export function renderTray(args: Args) {
  const [, updateArgs] = useArgs();
  return {
    components: { NotificationTray, Button },
    setup() {
      const rows = ref<NotificationEntry[]>(
        (args.notifications as NotificationEntry[]).map((n) => ({ ...n })),
      );
      const tab = ref<NotificationTab>(args.tab ?? "all");
      const category = ref<NotificationCategory | "">(args.category ?? "");
      const pages = ref(1);
      const matching = computed(() =>
        filterNotifications(rows.value, tab.value, category.value),
      );
      const loaded = computed(() =>
        matching.value.slice(0, pages.value * DEMO_PAGE_SIZE),
      );
      const unread = computed(() => rows.value.filter((n) => !n.read).length);

      const setRead = (ids: string[], read: boolean) => {
        for (const row of rows.value) if (ids.includes(row.id)) row.read = read;
      };
      const ids = (row: NotificationRow) => row.entries.map((e) => e.id);

      return {
        args,
        loaded,
        total: computed(() => matching.value.length),
        unread,
        tab,
        category,
        setTab(value: NotificationTab) {
          tab.value = value;
          pages.value = 1;
        },
        setCategory(value: NotificationCategory | "") {
          category.value = value;
          pages.value = 1;
        },
        setOpen(open: boolean) {
          // `updateArgs` syncs Controls; story tests only see the args write.
          Object.assign(args, { open });
          updateArgs({ open });
        },
        toggle: (row: NotificationRow) => setRead(ids(row), !row.read),
        read: (row: NotificationRow) => setRead(ids(row), true),
        readAll: () =>
          setRead(
            rows.value.map((r) => r.id),
            true,
          ),
        more: () => {
          pages.value += 1;
        },
      };
    },
    template: `
      <div
        class="fixed inset-y-0 left-0 flex flex-col gap-1 border-r border-outline-gray-1 bg-surface-sidebar p-2"
        :class="args.offsetClass === 'left-12' ? 'w-12' : 'w-60'"
      >
        <Button
          variant="ghost"
          icon-left="lucide-bell"
          label="Notifications"
          :class="args.offsetClass === 'left-12' ? '' : '!justify-start'"
          @click="setOpen(true)"
        />
      </div>
      <NotificationTray
        v-bind="args"
        :notifications="loaded"
        :total="total"
        :unread-count="unread"
        :tab="tab"
        :category="category"
        @update:open="setOpen"
        @update:tab="setTab"
        @update:category="setCategory"
        @toggle-read="toggle"
        @open="read"
        @mark-read="read"
        @mark-all-read="readAll"
        @load-more="more"
      />
    `,
  };
}
