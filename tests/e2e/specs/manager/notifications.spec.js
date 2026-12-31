const { test, expect } = require("../../playwright.fixture.cjs");
import * as allure from "allure-js-commons";
import path from "path";
import { signedInContext } from "../../helpers/storageStateHelper";
import { NavigationPage } from "../../pageObjects/navigationPage";
import { getDocument, updateDocument } from "../../utils/api/apiClient";
import { readJSONFile } from "../../utils/fileUtils";

// TC388 (data/manager/access.js) seeds three unread notifications for the Projects Manager
// login user, who is the one these cases open the tray as. Every case brings them back to
// unread first, because the ones before it may have read them.
const FIXTURE = "TC388";
const NOTIFICATION = "NextPMS Notifications";
const KEYS = ["notification1", "notification2", "notification3"];

test.describe.configure({ mode: "serial" });

test.describe("Global & Navigation: notifications and sign-out", () => {
  let data;
  let notices;

  test.beforeAll(async ({ jsonDir }) => {
    data = (await readJSONFile(path.join(jsonDir, `${FIXTURE}.json`)))[FIXTURE];
  });

  /** Runs `body` signed in as one of the seeded users, in a session of its own. */
  const signedInAs = async (browser, key, body) => {
    const context = await signedInContext(
      browser,
      data.employees[key].user,
      `access-${key}-nav`,
    );
    try {
      const page = await context.newPage();
      await body({ page, nav: new NavigationPage(page) });
    } finally {
      await context.close();
    }
  };

  const unread = async () => {
    notices = [];
    for (const key of KEYS) {
      const name = data.docs[key];
      await updateDocument(NOTIFICATION, name, { viewed: 0 });
      notices.push(await getDocument(NOTIFICATION, name));
    }
  };

  /** The seeded notifications all link to one project, so the tray shows them as one row, newest first. */
  const seededRow = (nav) => nav.trayItem(newest().title);
  const newest = () =>
    [...notices].sort((a, b) => b.creation.localeCompare(a.creation))[0];

  test("TC402: The notifications tray lists the unread notifications with their text and when they arrived", async ({
    browser,
  }) => {
    allure.story("Global & Navigation");
    await unread();
    await signedInAs(browser, "AcProjMgr", async ({ nav }) => {
      await nav.goto("/timesheet");
      await nav.openTray();
      await expect(
        nav.tray.getByText("Notifications", { exact: true }),
      ).toBeVisible();
      // Notifications on one document from the same day collapse into one row with a count.
      const item = seededRow(nav);
      await expect(item).toHaveCount(1);
      await expect(item).toContainText(newest().label);
      await expect(item).toContainText(`· ${notices.length}`);
      await expect(item).toContainText("Unread");
      await expect(
        nav.tray.getByRole("radio", { name: /Unread/ }),
      ).toContainText(String(notices.length));
    });
  });

  test("TC403: Clicking a notification opens the page it links to and marks it as read", async ({
    browser,
  }) => {
    allure.story("Global & Navigation");
    await unread();
    await signedInAs(browser, "AcProjMgr", async ({ page, nav }) => {
      await nav.goto("/timesheet");
      await nav.openTray();
      await seededRow(nav).click();
      await expect(page).toHaveURL(new RegExp(`${newest().url}$`));
      // Opening a collapsed row marks every notification in it read.
      for (const { name } of notices) {
        await expect
          .poll(async () => (await getDocument(NOTIFICATION, name)).viewed)
          .toBe(1);
      }

      // Read notifications stay under All, without the unread marker, and leave Unread.
      await nav.openTray();
      await expect(seededRow(nav)).toHaveCount(1);
      await expect(seededRow(nav)).not.toContainText("Unread");
      await nav.tray.getByRole("radio", { name: /Unread/ }).click();
      await expect(seededRow(nav)).toHaveCount(0);
    });
  });

  test("TC404: Mark all as read empties the tray and marks every notification as read", async ({
    browser,
  }) => {
    allure.story("Global & Navigation");
    await unread();
    await signedInAs(browser, "AcProjMgr", async ({ page, nav }) => {
      await nav.goto("/timesheet");
      await nav.openTray();
      await expect(seededRow(nav)).toContainText("Unread");

      await nav.markAllRead.click();
      await expect(seededRow(nav)).not.toContainText("Unread");
      for (const { name } of notices) {
        await expect
          .poll(async () => (await getDocument(NOTIFICATION, name)).viewed)
          .toBe(1);
      }
      await expect(nav.markAllRead).toBeDisabled();

      // After a reload the Unread tab holds none of them.
      await page.reload();
      await nav.openTray();
      await nav.tray.getByRole("radio", { name: /Unread/ }).click();
      await expect(nav.tray.getByText("You're all caught up")).toBeVisible();
    });
  });

  test("TC405: Log out ends the session and returns to the login page", async ({
    browser,
  }) => {
    allure.story("Global & Navigation");
    await signedInAs(browser, "AcSysMgr", async ({ page, nav }) => {
      await nav.goto("/timesheet");
      await nav.chooseFromMenu("Log out");
      await expect(page).toHaveURL(/\/login/);
      await expect(
        page.getByRole("textbox", { name: "Password" }),
      ).toBeVisible();

      await page.goto("/next-pms/timesheet", { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/login/);
    });
  });
});
