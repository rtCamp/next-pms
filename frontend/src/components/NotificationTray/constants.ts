import type { NotificationCategory } from "./types";

export interface CategoryOption {
  value: NotificationCategory | "";
  label: string;
  icon: string;
}

/** The category filter's options, all categories first. */
export const CATEGORY_OPTIONS: CategoryOption[] = [
  { value: "", label: "All categories", icon: "lucide-list" },
  { value: "mentions", label: "Mentions", icon: "lucide-at-sign" },
  { value: "timesheets", label: "Timesheets", icon: "lucide-clock" },
  { value: "leave", label: "Leave", icon: "lucide-calendar" },
  { value: "risks", label: "Risks", icon: "lucide-flame" },
  { value: "projects", label: "Projects", icon: "lucide-folder" },
  {
    value: "feedback",
    label: "Client feedback",
    icon: "lucide-message-square-quote",
  },
  { value: "growth", label: "Growth", icon: "lucide-trending-up" },
  { value: "reports", label: "Reports", icon: "lucide-file-text" },
];

/** Linked doctypes by category; mentions and reports are told apart by their title. */
export const CATEGORY_DOCTYPES: Record<
  Exclude<NotificationCategory, "mentions">,
  string[]
> = {
  timesheets: ["Timesheet"],
  leave: ["Leave Application"],
  risks: ["Risk"],
  projects: [
    "Project",
    "Project Status Update",
    "Project RAG Status",
    "Resource Allocation",
  ],
  feedback: ["Customer Feedback"],
  growth: ["PMS Growth Initiative"],
  reports: ["Project"],
};

/** A title with this word marks a mention, whatever it links to. */
export const MENTION_WORD = "mention";

/** PM report notifications link to the project; their title starts with this. */
export const REPORT_TITLE_PREFIX = "PM Report";

export const FALLBACK_ICON = "lucide-bell";

/** Owners that are scheduled jobs rather than people. */
export const SYSTEM_OWNERS = ["Administrator", "Guest"];

export const AVATAR_THEMES = [
  "blue",
  "green",
  "violet",
  "amber",
  "red",
] as const;

export const PAGE_SIZE = 20;
