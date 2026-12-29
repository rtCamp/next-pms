const { test, expect } = require("../../playwright.fixture.cjs");
import * as allure from "allure-js-commons";
import path from "path";
import { TimesheetWeeksPage } from "../../pageObjects/timesheetWeeksPage";
import {
  cancelDocument,
  deleteDocument,
  getDocList,
  updateDocument,
} from "../../utils/api/apiClient";
import { createTimesheet } from "../../utils/api/timesheetRequests";
import { dateInWeek, weekLabel } from "../../utils/dateUtils";
import { readJSONFile } from "../../utils/fileUtils";
import { findProjectId } from "../../utils/testCase";
import { scaleTimeout } from "../../utils/timeouts";

// "Sep 28": how the dialog prints a day.
const shortDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

test.describe("Employee: Submit a week for approval", () => {
  /** @type {TimesheetWeeksPage} */ let weeks;

  test.beforeEach(({ page }) => {
    weeks = new TimesheetWeeksPage(page);
  });

  test("TC220: A week that can be submitted offers its reporting manager and project managers as approvers and then reads Approval pending", async ({
    jsonDir,
  }) => {
    allure.story("Timesheet");
    // Five full seeded days, a slow submit and a status poll need more than the default.
    test.setTimeout(scaleTimeout(80000));
    const data = (await readJSONFile(path.join(jsonDir, "TC220.json")))[
      "TC220"
    ];
    const project = await findProjectId(data.payloadCreateProject);
    const label = weekLabel(3);
    const reviewer = data.employees.SubmitReviewer;

    // The case books its own week and removes it, so a retry starts from the same place.
    const booked = () =>
      getDocList(
        "Timesheet",
        [
          ["employee", "=", process.env.EMP_ID],
          ["parent_project", "=", project],
        ],
        { fields: ["name", "docstatus"] },
      );
    const clear = async () => {
      for (const { name, docstatus } of await booked()) {
        if (docstatus === 1) await cancelDocument("Timesheet", name);
        await deleteDocument("Timesheet", name);
      }
    };
    await clear();
    for (const day of ["Mon", "Tue", "Wed", "Thu", "Fri"]) {
      await createTimesheet(
        {
          task: data.payloadDeleteTask.taskID,
          description: "<p>TC220 - time to send for approval</p>",
          hours: "8",
          date: dateInWeek(3, day),
          employee: process.env.EMP_ID,
        },
        "admin",
      );
    }

    // The manager is EMP's reporting manager and this project's manager; the reviewer is
    // only its engineering manager.
    await updateDocument("Project", project, {
      custom_engineering_manager: reviewer.user.email,
    });

    try {
      await weeks.goto();
      await weeks.expandWeek(label);
      // Not submitted: the week can be sent.
      await expect(weeks.weekHeader(label)).toContainText("Not submitted");
      await expect(weeks.submitButton(label)).toBeVisible();

      await weeks.submitButton(label).click();
      await weeks.submitDialog.waitFor();
      await expect(weeks.submitDialog).toContainText(
        `${shortDate(dateInWeek(3, "Mon"))} - ${shortDate(dateInWeek(3, "Sun"))}`,
      );
      // The approver is the employee's reporting manager, and it has to be set.
      const sendTo = weeks.submitDialog.getByRole("combobox", {
        name: "Send to (required)",
      });
      await expect(sendTo).toHaveValue(process.env.REP_MAN_NAME);
      // Only people with a stake in this week: no other Projects Manager in the company.
      await sendTo.click();
      const options = weeks.page.getByRole("option");
      await expect(options).toHaveCount(2);
      for (const name of [process.env.REP_MAN_NAME, reviewer.name]) {
        await expect(options.filter({ hasText: name })).toHaveCount(1);
      }
      await options.filter({ hasText: process.env.REP_MAN_NAME }).click();
      await expect(sendTo).toHaveValue(process.env.REP_MAN_NAME);
      // The call can take over ten seconds on a busy site; the dialog closes after it.
      const submitted = weeks.page.waitForResponse(
        (res) =>
          res.url().includes("timesheet.submit_for_approval") &&
          res.request().method() === "POST",
        { timeout: scaleTimeout(45000) },
      );
      await weeks.submitDialog.getByRole("button", { name: "Submit" }).click();
      await submitted;
      await expect(weeks.submitDialog).toBeHidden({
        timeout: scaleTimeout(15000),
      });

      // Waiting for approval: nothing left to submit. The status is read from a fresh
      // load, as the grid only follows the server through a realtime event.
      await expect
        .poll(
          async () => {
            await weeks.reload(label);
            return weeks.weekStatus(label);
          },
          { timeout: scaleTimeout(60000), intervals: [3000] },
        )
        .toBe("Approval pending");
      await expect(weeks.submitButton(label)).toHaveCount(0);
    } finally {
      await clear();
      await updateDocument("Project", project, {
        custom_engineering_manager: "",
      });
    }
  });

  test("TC425: A week short of its expected hours shows the shortfall and can still be submitted", async ({
    jsonDir,
  }) => {
    allure.story("Timesheet");
    // A slow submit and a status poll need more than the default.
    test.setTimeout(scaleTimeout(80000));
    const data = (await readJSONFile(path.join(jsonDir, "TC425.json")))[
      "TC425"
    ];
    const project = await findProjectId(data.payloadCreateProject);
    const label = weekLabel(5);

    const booked = () =>
      getDocList(
        "Timesheet",
        [
          ["employee", "=", process.env.EMP_ID],
          ["parent_project", "=", project],
        ],
        { fields: ["name", "docstatus"] },
      );
    const clear = async () => {
      for (const { name, docstatus } of await booked()) {
        if (docstatus === 1) await cancelDocument("Timesheet", name);
        await deleteDocument("Timesheet", name);
      }
    };
    await clear();
    await createTimesheet(
      {
        task: data.payloadDeleteTask.taskID,
        description: "<p>TC425 - one hour of a full week</p>",
        hours: "1",
        date: dateInWeek(5, "Mon"),
        employee: process.env.EMP_ID,
      },
      "admin",
    );

    try {
      await weeks.goto();
      // The page loads four weeks at a time; the filter brings this one up.
      await weeks.filterByDate(dateInWeek(5, "Mon"), dateInWeek(5, "Sun"));
      await weeks.expandWeek(label);
      await weeks.submitButton(label).click();
      await weeks.submitDialog.waitFor();

      // The shortfall is a note under the week, not a blocking alert.
      // A spinner can also be a status while the approvers load, so match the note's text.
      await expect(
        weeks.submitDialog
          .getByRole("status")
          .filter({ hasText: /\d+:\d+ short of \d+:\d+/ }),
      ).toBeVisible();
      await expect(weeks.submitDialog.getByRole("alert")).toHaveCount(0);
      const sendTo = weeks.submitDialog.getByRole("combobox", {
        name: "Send to (required)",
      });
      await expect(sendTo).toHaveValue(process.env.REP_MAN_NAME);
      const submit = weeks.submitDialog.getByRole("button", {
        name: "Submit",
        exact: true,
      });
      await expect(submit).toBeEnabled();

      // The call can take over ten seconds on a busy site; the dialog closes after it.
      const submitted = weeks.page.waitForResponse(
        (res) =>
          res.url().includes("timesheet.submit_for_approval") &&
          res.request().method() === "POST",
        { timeout: scaleTimeout(45000) },
      );
      await submit.click();
      expect((await submitted).ok()).toBe(true);
      await expect(weeks.submitDialog).toBeHidden({
        timeout: scaleTimeout(15000),
      });

      // The grid only follows the server through a realtime event, so read a fresh load.
      await expect
        .poll(
          async () => {
            await weeks.reload(label);
            return weeks.weekStatus(label);
          },
          { timeout: scaleTimeout(60000), intervals: [3000] },
        )
        .toBe("Approval pending");
    } finally {
      await clear();
    }
  });
});
