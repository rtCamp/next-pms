import type { FieldHelp } from "@/components/InfoHoverCard";

export const REPORT_HELP: FieldHelp = {
  title: "Project report",
  summary:
    "Generate project report creates a Google Doc that sums up the project over the report duration, saved in the report drive link folder.",
  details: [
    "It draws on the Slack channel, the selected GitHub repository and board, and the billable hours logged on each task in that period.",
    "It needs a Slack channel and a report drive link. The Drive link is set as Google Drive Folder Link on the project's form in Desk.",
    "You get a notification when the report is ready or if it fails.",
  ],
  wiki: "Reports#generate-a-project-report",
};

export const RESYNC_TOOLTIP =
  "Reloads the list to show the latest status. It also updates on its own while a report is generating.";
