const { test, expect } = require("../../playwright.fixture.cjs");
import path from "path";
import { TimesheetPage } from "../../pageObjects/timesheetPage";
import * as allure from "allure-js-commons";
import { readJSONFile } from "../../utils/fileUtils";
import { findProjectId } from "../../utils/testCase";
import {
  durationToSeconds,
  getDateForWeekday,
  getFormattedDate,
  secondsToDuration,
} from "../../utils/dateUtils";
import { createTimesheet } from "../../utils/api/timesheetRequests";
import {
  cancelDocument,
  deleteDocument,
  getDocList,
} from "../../utils/api/apiClient";

//Add type hints to help VS Code recognize TimesheetPage
/** @type {TimesheetPage} */
let timesheetPage;
const TIME_ENTRIES_UPDATED_MSG = "Time Entry submitted successfully";

// Sequential within this file: these tests share one account and one week.
// TC5 adds a row, TC6 deletes one and TC7 submits the week - once submitted
// the other two cannot edit it.
// "default" rather than "serial" - serial would also skip the rest of the
// block after a failure.
test.describe.configure({ mode: "serial" });

test.describe("Employee3 : Timesheet", () => {
  test.beforeEach(async ({ page }) => {
    // Instantiate page objects
    timesheetPage = new TimesheetPage(page);
    // Switch to Timesheet tab
    await timesheetPage.goto();
  });
  test("TC5: Add a new row in the already added time.  ", async ({
    page,
    jsonDir,
  }) => {
    allure.story("Timesheet");
    const stubPath = path.join(jsonDir, "TC5.json");
    const data = await readJSONFile(stubPath);
    const TC5data = data.TC5;

    // Store cell text before new row addition
    const beforeCellText = await timesheetPage.getCellText(TC5data.cell);

    // Add time entry
    await timesheetPage.addTimeRow(TC5data.cell, {
      duration: TC5data.taskInfo.duration,
      desc: TC5data.taskInfo.desc,
    });

    //Verify notification
    await expect(
      timesheetPage.toastNotification(TIME_ENTRIES_UPDATED_MSG),
    ).toBeVisible();
    // Reload page to ensure changes are reflected
    await page.reload();

    // Assertions
    const afterCellText = await timesheetPage.getCellText(TC5data.cell);
    const afterDuration = secondsToDuration(
      durationToSeconds(beforeCellText) +
        durationToSeconds(TC5data.taskInfo.duration),
    );
    expect(afterCellText).toContain(afterDuration);

    const cellTooltipText = await timesheetPage.getCellTooltipText(
      TC5data.cell,
    );
    expect(cellTooltipText).toContain(TC5data.taskInfo.desc);
  });

  test("TC6: Delete the added time entry from the non-submitted timesheet.  ", async ({
    page,
    jsonDir,
  }) => {
    allure.story("Timesheet");
    const stubPath = path.join(jsonDir, "TC6.json");
    const data = await readJSONFile(stubPath);
    const TC6data = data.TC6;
    // Import liked tasks
    await timesheetPage.importLikedTasks();

    // Delete time entry
    await timesheetPage.deleteTimeRow(TC6data.cell, {
      desc: TC6data.taskInfo.desc,
    });

    // Reload page to ensure changes are reflected
    await page.reload();

    // Assertions
    const cellText = await timesheetPage.getCellText(TC6data.cell);
    expect(cellText).toContain("-");
  });

  test("TC7: Submit the weekly timesheet ", async ({ page, jsonDir }) => {
    allure.story("Timesheet");
    const TC7data = (await readJSONFile(path.join(jsonDir, "TC7.json"))).TC7;
    const { task, employee } = TC7data.payloadCreateTimesheet;

    const project = await findProjectId(TC7data.payloadCreateProject);
    const days = ["Tue", "Wed", "Thu", "Fri"].map((day) =>
      getFormattedDate(getDateForWeekday(day)),
    );
    const clear = async () => {
      const filled = await getDocList(
        "Timesheet",
        [
          ["employee", "=", employee],
          ["parent_project", "=", project],
          ["start_date", "in", days],
        ],
        { fields: ["name", "docstatus"] },
      );
      for (const { name, docstatus } of filled) {
        if (docstatus === 1) await cancelDocument("Timesheet", name);
        await deleteDocument("Timesheet", name);
      }
    };
    await clear();

    try {
      // A week short of its expected hours cannot be sent, so the rest of it is booked first.
      // Most of these days are still ahead; the admin API user books them as the global seeding does.
      for (const date of days) {
        await createTimesheet(
          {
            task,
            description: "<p>TC7 - fills the week to its expected hours.</p>",
            hours: "8",
            date,
            employee,
          },
          "admin",
        );
      }
      await page.reload();

      // Submit timesheet
      await timesheetPage.submitTimesheet();

      // Reload page to ensure changes are reflected
      await page.reload({ waitUntil: "networkidle" });

      // Get timesheet status
      const status = await timesheetPage.getTimesheetStatus();

      // Assertions
      // The app renders "Approval pending" - matched case-insensitively so a
      // capitalisation tweak in the UI does not fail a behavioural test.
      expect(status).toMatch(/^approval pending$/i);
    } finally {
      await clear();
    }
  });
});
