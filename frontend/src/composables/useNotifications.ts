import {
  computed,
  inject,
  markRaw,
  onScopeDispose,
  provide,
  reactive,
  ref,
  toValue,
  watch,
  type ComputedRef,
  type InjectionKey,
  type MaybeRefOrGetter,
  type Ref,
} from "vue";
import { useRouter } from "vue-router";
import { toast, useCall } from "frappe-ui";
import {
  CATEGORY_DOCTYPES,
  MENTION_WORD,
  NotificationToast,
  PAGE_SIZE,
  REPORT_TITLE_PREFIX,
  SYSTEM_OWNERS,
  notificationCategory,
  type NotificationCategory,
  type NotificationEntry,
  type NotificationRow,
  type NotificationTab,
} from "@/components/NotificationTray";
import { useSession } from "@/session";
import { useSocket } from "@/socket";
import { errorMessage } from "@/utils/errors";

const NOTIFICATION_DOCTYPE = "NextPMS Notifications";
const LIST_URL = `/api/v2/document/${encodeURIComponent(NOTIFICATION_DOCTYPE)}`;
const COUNT_URL = `/api/v2/doctype/${encodeURIComponent(NOTIFICATION_DOCTYPE)}/count`;
const MARK_AS_VIEWED_URL =
  "/api/v2/method/next_pms.next_pms.doctype.nextpms_notifications.nextpms_notifications.mark_as_viewed";
const USER_LIST_URL = "/api/v2/method/frappe.client.get_list";
const APP_BASE = "/next-pms";
const TOAST_DURATION = 8000;
const FIELDS = [
  "name",
  "label",
  "title",
  "creation",
  "owner",
  "linked_doctype",
  "linked_document",
  "url",
  "viewed",
];

export interface NotificationDoc {
  name: string;
  label: string;
  title: string | null;
  creation: string;
  owner: string;
  linked_doctype: string | null;
  linked_document: string | null;
  url: string | null;
  viewed: 0 | 1;
}

interface UserInfo {
  name: string;
  full_name: string | null;
  user_image: string | null;
}

type FilterTuple = [string, string, string | number | string[]];
type QueryParams = Record<string, string | number>;

const NOT_MENTION: FilterTuple = ["title", "not like", `%${MENTION_WORD}%`];
const IS_REPORT: FilterTuple = ["title", "like", `${REPORT_TITLE_PREFIX}%`];
const NOT_REPORT: FilterTuple = [
  "title",
  "not like",
  `${REPORT_TITLE_PREFIX}%`,
];

/** The server filters for a category, matching `notificationCategory`. */
export function categoryFilters(
  category: NotificationCategory | "",
): FilterTuple[] {
  if (!category) return [];
  if (category === "mentions") return [["title", "like", `%${MENTION_WORD}%`]];
  const doctypes: FilterTuple = [
    "linked_doctype",
    "in",
    CATEGORY_DOCTYPES[category],
  ];
  if (category === "reports") return [doctypes, IS_REPORT, NOT_MENTION];
  if (category === "projects") return [doctypes, NOT_MENTION, NOT_REPORT];
  return [doctypes, NOT_MENTION];
}

/** `"Project Status Update"` → `"project-status-update"`, as Desk routes name doctypes. */
function deskSlug(doctype: string): string {
  return doctype
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/[\s_]+/g, "-")
    .toLowerCase();
}

/**
 * A notification document as a tray entry. It links to its URL, an app page, else to the linked
 * document in Desk. Notifications a person caused carry them as sender; scheduled jobs (owned by
 * Administrator) and the ones users cause for themselves (a PM report they asked for) don't.
 */
export function toNotificationEntry(
  doc: NotificationDoc,
  recipient: string,
  users: ReadonlyMap<string, UserInfo> = new Map(),
): NotificationEntry {
  const deskHref =
    doc.linked_doctype && doc.linked_document
      ? `/desk/${deskSlug(doc.linked_doctype)}/${doc.linked_document}`
      : undefined;
  const user = users.get(doc.owner);
  const person =
    doc.owner && !SYSTEM_OWNERS.includes(doc.owner) && doc.owner !== recipient;
  return {
    id: doc.name,
    category: notificationCategory(doc.linked_doctype, doc.title),
    title: doc.title || undefined,
    text: doc.label,
    createdAt: doc.creation,
    read: Boolean(doc.viewed),
    href: doc.url || deskHref,
    opensInDesk: !doc.url && Boolean(deskHref),
    sender: person
      ? {
          name: user?.full_name || doc.owner,
          image: user?.user_image || undefined,
        }
      : undefined,
    threadKey:
      doc.linked_doctype && doc.linked_document
        ? `${doc.linked_doctype}/${doc.linked_document}`
        : doc.url || undefined,
  };
}

export interface AppNotifications {
  /** The loaded notifications for the tray's tab and category, newest first. */
  notifications: ComputedRef<NotificationEntry[]>;
  /** The 20 latest unread notifications, whatever the tray's tab and category. */
  recentUnread: ComputedRef<NotificationEntry[]>;
  recentUnreadLoading: ComputedRef<boolean>;
  /** Unread notifications in all, loaded or not. */
  unreadCount: ComputedRef<number>;
  /** Notifications matching the tab and category, loaded or not. */
  total: ComputedRef<number>;
  loading: ComputedRef<boolean>;
  /** Whether the shell's notification tray is open. */
  trayOpen: Ref<boolean>;
  tab: Ref<NotificationTab>;
  category: Ref<NotificationCategory | "">;
  /** Loads the next page of older notifications. */
  loadMore: () => void;
  markAsViewed: (ids: string[]) => Promise<void>;
  markAsUnread: (ids: string[]) => Promise<void>;
  markAllAsViewed: () => Promise<void>;
  /** Marks a tray row read, or unread when it is read. */
  toggleRead: (row: NotificationRow) => Promise<void>;
  /**
   * Marks the notification read (or `unreadIds`, for a row that collapses several), then follows
   * its link: in the app when it has a page, else in Desk.
   */
  openNotification: (
    notification: NotificationEntry,
    unreadIds?: string[],
  ) => Promise<void>;
}

const notificationsKey: InjectionKey<AppNotifications> =
  Symbol("notifications");

/**
 * Loads the signed-in user's notifications for the whole app, a page of 20 at a time, for the
 * tray's tab and category, with the true unread count. Reloads on the realtime `notification` and
 * `pm_report_ready` events, and shows a toast for a new notification. Call once, in the shell;
 * `enabled` gates the loading on the user's roles.
 */
export function provideNotifications(
  enabled: MaybeRefOrGetter<boolean>,
): AppNotifications {
  const session = useSession();
  const socket = useSocket();
  const router = useRouter();

  const trayOpen = ref(false);
  const tab = ref<NotificationTab>("all");
  const category = ref<NotificationCategory | "">("");
  const pages = ref(1);
  watch([tab, category], () => {
    pages.value = 1;
  });

  const ownFilter = (): FilterTuple[] => [["user", "=", session.userId ?? ""]];
  const unreadFilters = () => [...ownFilter(), ["viewed", "=", 0]];
  const filters = computed(() => [
    ...(tab.value === "unread" ? unreadFilters() : ownFilter()),
    ...categoryFilters(category.value),
  ]);

  const listCall = useCall<NotificationDoc[], QueryParams>({
    url: LIST_URL,
    method: "GET",
    params: () => ({
      fields: JSON.stringify(FIELDS),
      filters: JSON.stringify(filters.value),
      order_by: "creation desc",
      limit: pages.value * PAGE_SIZE,
    }),
    immediate: false,
  });
  const totalCall = useCall<number, QueryParams>({
    url: COUNT_URL,
    method: "GET",
    params: () => ({ filters: JSON.stringify(filters.value) }),
    immediate: false,
  });
  const unreadCall = useCall<number, QueryParams>({
    url: COUNT_URL,
    method: "GET",
    params: () => ({ filters: JSON.stringify(unreadFilters()) }),
    immediate: false,
  });
  // The latest unread ones whatever the tray shows: the dashboard card lists them, and the
  // newest one is what a toast announces.
  const recentUnreadCall = useCall<NotificationDoc[], QueryParams>({
    url: LIST_URL,
    method: "GET",
    params: () => ({
      fields: JSON.stringify(FIELDS),
      filters: JSON.stringify(unreadFilters()),
      order_by: "creation desc",
      limit: PAGE_SIZE,
    }),
    immediate: false,
  });

  const canLoad = () => toValue(enabled) && Boolean(session.userId);

  function reloadList() {
    if (!canLoad()) return;
    listCall.reload();
    totalCall.reload();
  }
  /** Reloads everything; `announce` toasts a notification that arrived since the last reload. */
  function reloadAll(announce = false) {
    if (!canLoad()) return;
    reloadList();
    unreadCall.reload();
    void reloadRecentUnread(announce);
  }

  // The roles arrive with the session, after the shell is set up.
  watch(canLoad, (load) => load && reloadAll(), { immediate: true });
  watch(
    () => [JSON.stringify(filters.value), pages.value],
    () => reloadList(),
  );

  // Senders' names and photos, fetched once per person.
  const users = reactive(new Map<string, UserInfo>());
  const usersCall = useCall<UserInfo[], QueryParams>({
    url: USER_LIST_URL,
    method: "GET",
    immediate: false,
  });
  async function loadUsers(docs: NotificationDoc[]) {
    const missing = [
      ...new Set(
        docs
          .map((doc) => doc.owner)
          .filter(
            (owner) =>
              owner &&
              !SYSTEM_OWNERS.includes(owner) &&
              owner !== session.userId &&
              !users.has(owner),
          ),
      ),
    ];
    if (!missing.length) return;
    const found = await usersCall
      .submit({
        doctype: "User",
        fields: JSON.stringify(["name", "full_name", "user_image"]),
        filters: JSON.stringify([["name", "in", missing]]),
        limit_page_length: missing.length,
      })
      .catch(() => null);
    // Unknown or unreadable users keep their email as the name.
    for (const owner of missing) {
      const user = found?.find((row) => row.name === owner);
      users.set(
        owner,
        user ?? { name: owner, full_name: null, user_image: null },
      );
    }
  }
  watch(
    () => listCall.data,
    (docs) => {
      if (docs) void loadUsers(docs);
    },
  );

  const recipient = () => session.userId ?? "";
  const entry = (doc: NotificationDoc) =>
    toNotificationEntry(doc, recipient(), users);

  const docs = computed(() => (toValue(enabled) ? (listCall.data ?? []) : []));

  const markViewedCall = useCall<unknown, { name?: string }>({
    url: MARK_AS_VIEWED_URL,
    method: "POST",
    immediate: false,
  });
  const unreadTarget = ref("");
  const markUnreadCall = useCall<unknown, { viewed: 0 }>({
    url: computed(
      () => `${LIST_URL}/${encodeURIComponent(unreadTarget.value)}`,
    ),
    method: "PUT",
    immediate: false,
  });

  /** Runs the writes one by one (a new submit aborts the one in flight), then reloads; a failure shows a toast. */
  async function write(run: () => Promise<void>) {
    try {
      await run();
    } catch (error) {
      toast.error(errorMessage(error));
    }
    reloadAll();
  }

  async function markAsViewed(ids: string[]) {
    await write(async () => {
      for (const name of ids) await markViewedCall.submit({ name });
    });
  }

  async function markAsUnread(ids: string[]) {
    await write(async () => {
      for (const name of ids) {
        unreadTarget.value = name;
        await markUnreadCall.submit({ viewed: 0 });
      }
    });
  }

  async function markAllAsViewed() {
    await write(async () => {
      await markViewedCall.submit({});
    });
  }

  async function openNotification(
    notification: NotificationEntry,
    unreadIds: string[] = notification.read ? [] : [notification.id],
  ) {
    if (unreadIds.length) await markAsViewed(unreadIds);
    const href = notification.href;
    if (!href) return;
    if (href === APP_BASE || href.startsWith(`${APP_BASE}/`)) {
      trayOpen.value = false;
      await router.push(href.slice(APP_BASE.length) || "/");
    } else {
      window.location.assign(href);
    }
  }

  // The newest unread notification at the last check, so a new one is toasted once.
  let checked = false;
  let latestSeen: Pick<NotificationDoc, "name" | "creation"> | null = null;
  async function reloadRecentUnread(announce: boolean) {
    await recentUnreadCall.reload();
    const latest = recentUnreadCall.data?.[0] ?? null;
    // AI allocations refresh an unread row's `creation` rather than adding one.
    const isNew =
      checked &&
      latest !== null &&
      (!latestSeen ||
        latest.creation > latestSeen.creation ||
        (latest.creation === latestSeen.creation &&
          latest.name !== latestSeen.name));
    checked = true;
    if (latest) latestSeen = { name: latest.name, creation: latest.creation };
    if (!announce || !isNew || trayOpen.value) return;
    await loadUsers([latest]);
    const notification = entry(latest);
    toast.custom(markRaw(NotificationToast), {
      duration: TOAST_DURATION,
      closeButton: false,
      classes: { toast: "!w-auto !bg-transparent !p-0 !shadow-none" },
      componentProps: {
        notification,
        onOpen: () => openNotification(notification),
        onViewAll: () => {
          trayOpen.value = true;
        },
      },
    });
  }
  const onNotification = () => reloadAll(true);
  const onReportReady = () => reloadAll();
  socket.on("notification", onNotification);
  socket.on("pm_report_ready", onReportReady);
  onScopeDispose(() => {
    socket.off("notification", onNotification);
    socket.off("pm_report_ready", onReportReady);
  });

  const notifications: AppNotifications = {
    notifications: computed(() => docs.value.map(entry)),
    recentUnread: computed(() =>
      toValue(enabled) ? (recentUnreadCall.data ?? []).map(entry) : [],
    ),
    recentUnreadLoading: computed(() => recentUnreadCall.loading),
    unreadCount: computed(() =>
      toValue(enabled) ? (unreadCall.data ?? 0) : 0,
    ),
    total: computed(() => (toValue(enabled) ? (totalCall.data ?? 0) : 0)),
    loading: computed(() => listCall.loading),
    trayOpen,
    tab,
    category,
    loadMore: () => {
      pages.value += 1;
    },
    markAsViewed,
    markAsUnread,
    markAllAsViewed,
    toggleRead: (row) =>
      row.read
        ? markAsUnread(row.entries.map((e) => e.id))
        : markAsViewed(row.entries.filter((e) => !e.read).map((e) => e.id)),
    openNotification,
  };
  provide(notificationsKey, notifications);
  return notifications;
}

/**
 * The shell's notifications. Without the shell (stories) or for a user without
 * notification access, an empty set whose actions do nothing.
 */
export function useNotifications(): AppNotifications {
  return (
    inject(notificationsKey, null) ?? {
      notifications: computed(() => []),
      recentUnread: computed(() => []),
      recentUnreadLoading: computed(() => false),
      unreadCount: computed(() => 0),
      total: computed(() => 0),
      loading: computed(() => false),
      trayOpen: ref(false),
      tab: ref("all"),
      category: ref(""),
      loadMore: () => {},
      markAsViewed: async () => {},
      markAsUnread: async () => {},
      markAllAsViewed: async () => {},
      toggleRead: async () => {},
      openNotification: async () => {},
    }
  );
}
