import type { HelpTip } from "@/components/HelpPanel";
import { BudgetBurnBar } from "@/components/BudgetBurnBar";
import type { FieldHelp } from "@/components/InfoHoverCard";
import RagDot from "./cells/RagDot.vue";
import { RAG_LABELS } from "./constants";
import type { RagStatus } from "./types";

const FORECAST_COST =
  "Forecast cost is the cost of allocated work from today onwards.";

export const PROJECT_LIST_HELP = {
  name: {
    title: "Project health",
    summary:
      "The coloured dot before a project's name shows how the project is doing.",
    legend: [
      {
        label: RAG_LABELS.red,
        component: RagDot,
        props: { status: "red" },
      },
      {
        label: RAG_LABELS.amber,
        component: RagDot,
        props: { status: "amber" },
      },
      {
        label: RAG_LABELS.green,
        component: RagDot,
        props: { status: "green" },
      },
    ],
    details: [
      "It is worked out automatically from cost and hours burn, open risks, overdue milestones, overdue invoices and customer feedback. The worst one decides the colour.",
      "Open projects are refreshed every week, and sooner when a risk, milestone, invoice or customer feedback changes.",
    ],
    wiki: "RAG-Statistics#introduction",
  },
  burn_rate_per_week: {
    title: "Burn rate/week",
    summary:
      "How much billable work is logged per week, valued at billing rates.",
    formula: "Value of billable time logged ÷ weeks since the Start date",
    details: [
      "A project less than a week old counts as one week.",
      "Shows — when no billable time is logged or the project has no start date.",
    ],
    wiki: "Projects#list-view",
  },
  cost_burn_percent: {
    title: "Cost burn",
    summary:
      "How much of the total budget is used up so far, with the forecast for upcoming work added on.",
    formula: "Used so far ÷ total budget",
    legend: [
      {
        label: "Used so far",
        component: BudgetBurnBar,
        props: { value: 40, size: "sm", class: "w-20" },
      },
      {
        label: "Forecast to come",
        component: BudgetBurnBar,
        props: { value: 0, secondaryValue: 40, size: "sm", class: "w-20" },
      },
      {
        label: "Target cost",
        component: BudgetBurnBar,
        props: { value: 0, markerValue: 80, size: "sm", class: "w-20" },
      },
      {
        label: "Under 60% of target cost",
        component: BudgetBurnBar,
        props: {
          value: 20,
          secondaryValue: 15,
          markerValue: 80,
          size: "sm",
          class: "w-20",
        },
      },
      {
        label: "60–80% of target cost",
        component: BudgetBurnBar,
        props: {
          value: 30,
          secondaryValue: 25,
          markerValue: 80,
          size: "sm",
          class: "w-20",
        },
      },
      {
        label: "Over 80% of target cost",
        component: BudgetBurnBar,
        props: {
          value: 40,
          secondaryValue: 30,
          markerValue: 80,
          size: "sm",
          class: "w-20",
        },
      },
    ],
    details: [
      "Used so far is the billing value of time logged on a billable project, or the cost of time logged on a Non-Billable one.",
      FORECAST_COST,
      "The colour compares used plus forecast with the target cost, or with the total budget when no target cost is set.",
    ],
    wiki: "Projects#list-view",
  },
  total_budget: {
    title: "Total budget",
    summary:
      "The project's budget. Billable projects use the total of their submitted Sales Orders. Non-Billable projects use their Estimated Cost.",
    wiki: "Projects#list-view",
  },
  profit_margin: {
    title: "Profit margin",
    summary:
      "The share of the total budget left over after the cost so far and the forecast cost of upcoming work.",
    formula:
      "(Total budget − cost so far − forecast cost) ÷ total budget × 100",
    details: [
      "Cost so far is the cost of time logged on the project.",
      FORECAST_COST,
    ],
    wiki: "Projects#list-view",
  },
  lifetime_value_to_date: {
    title: "Lifetime value to date",
    summary:
      "The lifetime value entered on the project's form in Desk. It isn't calculated from invoices or time logged.",
    details: ["Shows — when nobody has entered a value."],
    wiki: "Projects#list-view",
  },
} satisfies Record<string, FieldHelp>;

export const CURRENCY_HELP: FieldHelp = {
  title: "Currency",
  summary:
    "Shows the Burn rate/week, Total budget and Lifetime value to date columns in this currency, converted at today's exchange rate.",
  details: [
    "Clear it to show each project's amounts in its own currency.",
    "Kanban shows no amounts, so this has no effect there.",
  ],
  wiki: "Projects#view-switcher-and-toolbar",
};

export const CURRENCY_SORT_TOOLTIP =
  "Select a Currency first. Amounts in different currencies can't be compared.";

export const PROJECT_HEALTH_TOOLTIP: Record<RagStatus, string> = {
  red: `Health: ${RAG_LABELS.red}`,
  amber: `Health: ${RAG_LABELS.amber}`,
  green: `Health: ${RAG_LABELS.green}`,
};

export const KANBAN_CARD_TOOLTIP = {
  dates: "Start and end date",
  projectManager: "Project manager",
  leadEngineer: "Lead engineer",
  billingType: "Billing type",
};

export const PROJECTS_TIPS: HelpTip[] = [
  {
    id: "switch-view",
    title: "Switch views from the page title",
    body: "Move between List view, Kanban view and your saved views. The filters you set carry over between List view and Kanban view.",
    steps: [
      "Select the view name next to Projects, such as List view.",
      "Select Kanban view or one of your saved views.",
    ],
    wiki: "Projects#switch-between-list-and-kanban",
    motion: () => import("@/assets/motions/switch-view?motion"),
  },
  {
    id: "save-view",
    title: "Save your filters and columns as a view",
    body: "Keep a set of filters, sort and columns to come back to later. On a saved view, select Save changes and then Update to keep new changes.",
    steps: [
      "Set the filters, sort and columns you want.",
      "Select Create view in the toolbar.",
      "Enter a name and select Create.",
    ],
    wiki: "Saved-Views#create-a-saved-view",
    motion: () => import("@/assets/motions/save-view?motion"),
  },
  {
    id: "sort-list",
    title: "Sort the list",
    body: "Change the order of the projects in List view. Selecting a column name sorts by it too, and right-clicking it offers both orders.",
    steps: [
      "Select ⋯ at the end of the toolbar, then Sort.",
      "Select a field, such as Start date. Select it again to reverse the order.",
    ],
    wiki: "Projects#view-switcher-and-toolbar",
    motion: () => import("@/assets/motions/sort-list?motion"),
  },
  {
    id: "add-column",
    title: "Add a column",
    body: "Show a hidden column, such as Project type, at the end of the table.",
    steps: [
      "In List view, select ⋯ at the end of the toolbar, then Columns.",
      "Select a column without a tick, such as Project type.",
    ],
    wiki: "Projects#customise-columns",
    motion: () => import("@/assets/motions/add-column?motion"),
  },
  {
    id: "remove-column",
    title: "Remove a column",
    body: "Hide a column you don't need. Reset columns in Columns brings back the default columns.",
    steps: [
      "In List view, select ⋯ at the end of the toolbar, then Columns.",
      "Select a ticked column. You can also right-click a column name and select Hide column.",
    ],
    wiki: "Projects#customise-columns",
    motion: () => import("@/assets/motions/remove-column?motion"),
  },
  {
    id: "reorder-columns",
    title: "Move a column",
    body: "Change the order of the columns in List view. You can also drag a column header sideways, or drag a column by its handle in Columns.",
    steps: ["Right-click a column name.", "Select Move left or Move right."],
    wiki: "Projects#customise-columns",
    motion: () => import("@/assets/motions/reorder-columns?motion"),
  },
  {
    id: "pin-column",
    title: "Pin a column",
    body: "Pinned columns stay at the left of the table as you scroll sideways. You can pin up to 3.",
    steps: [
      "Right-click a column name.",
      "Select Pin column. Select Unpin column to undo it.",
    ],
    wiki: "Projects#customise-columns",
    motion: () => import("@/assets/motions/pin-column?motion"),
  },
  {
    id: "change-phase",
    title: "Drag a card to change its phase",
    body: "In Kanban view, drag a project's card to another phase column. The new phase is saved at once.",
    wiki: "Projects#kanban-view",
    motion: () => import("@/assets/motions/change-phase?motion"),
  },
];
