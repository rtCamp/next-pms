# Components

Components frappe-ui lacks. Build from frappe-ui first and add one here only for a real gap (P1).

## Folder layout

One folder per component, named after it:

```
MonthPicker/
  MonthPicker.vue                        the component
  MonthPicker.stories.ts                 visual stories (P5)
  MonthPicker.interactions.stories.ts    stories with play functions, run as tests (P5)
  MonthPicker.fixtures.ts                sample data both story files share, when needed
  types.ts                               props, emits and other public types
  index.ts                               public exports: the component, `export type * from "./types"`, plus any constants
```

A folder may also hold sub-components (`FilterRow.vue`, `CommentItem.vue`), `constants.ts`, `utils.ts` or
`icons.ts`. Import components through the folder's `index.ts`, never from the `.vue` file directly. Helpers shared
across components live in `src/utils/`.

## Catalogue

| Folder | Exports |
|---|---|
| `AddTime/` | `AddTime` (the Add time dialog's form: entry, validation, calendar events into the comment), `AddTimeDialog` (loads lookups, hours left and calendar events, and saves) |
| `ApprovalStatus/` | `ApprovalStatus`, `APPROVAL_STATUSES`, `APPROVAL_STATUS_ICONS` |
| `BudgetBurnBar/` | `BudgetBurnBar`, `budgetBurnTier` |
| `CalendarTimeline/` | `CalendarTimeline`, `EventChip`, `DEFAULT_VISIBLE_DAYS`, date helpers re-exported from `utils/date` |
| `ColumnSelector/` | `ColumnSelector` |
| `Comments/` | `Comments` |
| `DayChip/` | `DayChip` |
| `DurationInput/` | `DurationInput` |
| `ErrorFallback/` | `ErrorFallback` |
| `Filter/` | `Filter`, `FilterLinkValue` (the `#link-value` input: searches the field's doctype or `customMethod`), `DEFAULT_OPERATORS` |
| `GanttGrid/` | `GanttGrid` (the Team and Project allocations grid: weeks of day columns, employee or project rows with their allocation bars, hover cards, resize and drag-to-create; renders and emits, fetches nothing; needs `provideUnsavedChanges()` above it) and its row and event types; `GanttBar` and `GanttTimeoffBar` (the bars alone, for help legends); its day-column sizes and `buildTimeline` / `columnIndex`, also used by the Calendar tab's Gantt |
| `HelpPanel/` | `HelpPanel` (the sidebar's non-modal Help panel: the page's tips and the tips for every page, in an accordion, filtered by role), `HelpTip`, `visibleTips` |
| `InfoHoverCard/` | `InfoHoverCard` (the info icon beside a label: a card explaining it on hover or focus, with a wiki link, or a plain tooltip), `FieldHelp`, `WIKI_BASE` |
| `ListTable/` | `ListTable` (a frappe-ui `List` with CRM-style headers: right-click menu to sort, pin, move and hide, drag to reorder within pinned or scrolling columns, resize, sticky pinned columns, row links, infinite scroll), `ListTableMore` (the toolbar's ⋯ menu with the Columns and Sort panels), `ListTableSearch` (a search box with a Like / Equals toggle), the pure layout helpers (`gridTracks`, `togglePin`, `reorderGroup`, `cycleSort`, `flipSort`, …) and their types; `composables/useColumnLayout.ts` keeps a layout in the URL |
| `LoadingOverlay/` | `LoadingOverlay` |
| `MonthPicker/` | `MonthPicker` |
| `MotionPlayer/` | `MotionPlayer` (plays a help motion, a `?motion` import of a folder in `src/assets/motions/`, as live DOM with play/pause, replay, scrubbing and enlarge/shrink), `MotionDialogPlayer` (a tip's inline player that enlarges into a dialog); `kit.ts` is the runtime the scenes call, `motionTokens.css` maps the scenes' old `--color-*` variables to frappe-ui's |
| `NotificationTray/` | `NotificationTray` (the sidebar's tray: All / Unread tabs, a category filter, day groups, repeats on one document collapsed into a row, mark read or unread, Load older; renders and emits, fetches nothing), `NotificationToast` (the body of the new-notification toast), `NotificationAvatar` (sender avatar with a category badge, or the category icon), `notificationCategory`, `notificationIcon`, `notificationTimeLabel`, the category options and the doctypes behind each |
| `PhaseIcon/` | `PhaseIcon` (a project phase's colour), `PROJECT_PHASE_COLORS` |
| `ProgressBar/` | `ProgressBar` |
| `RichText/` | `RichText` (read-only editor HTML, e.g. comments; `kit="richText"` for long-form text), `richTextExtensions()` (the rich-text editor's extensions) |
| `SortSelector/` | `SortSelector` |
| `TaskBadges/` | `TaskBadges` (a task's due date and project) |
| `TaskLog/` | `TaskLog` (view), `TaskLogDialog` (loads its data), `useTaskLog`, `TASK_LOG_RANGES`, `DEFAULT_TASK_LOG_RANGE` |
| `TaskProgress/` | `TaskProgress` |
| `TaskStatus/` | `TaskStatus`, `TASK_STATUSES`, `TASK_STATUS_ICONS` |
| `Timesheet/` | Timesheet rows: `HeaderRow`, `WeekRow`, `MemberRow`, `ProjectRow`, `TaskRow`, `TimeOffRow`, `TotalRow`; rows that derive their hours from timesheet data: `WeekGroup`, `MemberGroup`, `ProjectGroup` (collapsible, rows below in the slot), `TaskWeekRow`, `TimeOffWeekRow`; `LoadMoreRow` (paging skeleton and sentinel); the derivation in `utils.ts` (`computeWeekTotals`, `computeTaskCells`, …); `TaskCard` (a task's hover card), `APPROVAL_STATUS_BADGE`, `SUBMIT_ACTION_LABEL`, `totalHoursClass`; approval and task status helpers (`APPROVAL_STATUS_PARAMS`, `approvalStatusFromParam`, `canSubmitForApproval`, `toApprovalStatus`, `NO_APPROVAL_STATUS`, `toTaskStatus`, `TOTAL_HOURS_THEME`) and the timesheet data types |
| `UnsavedChangesDialog/` | `UnsavedChangesDialog` (the Save Changes prompt for `provideUnsavedChanges` in `composables/useUnsavedChanges.ts`) |
| `WidestOption/` | `WidestOption` (sizes a select or combobox to its widest value, rendering each one in an invisible sizer grid) |

Look up props and usage with the Storybook MCP (`docs-list` / `docs-show`), not from this table. Keep the table in
sync when adding, renaming or removing a component.

## Adding a component

- Build from frappe-ui first; add a component only for a real gap (P1).
- Ship stories with the component; cover its behaviour with interaction stories (P5).
- Done when `npm run lint`, `npm run type-check` and `npm run test-storybook -- --run` pass.
