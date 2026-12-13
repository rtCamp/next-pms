import frappe
from erpnext import get_default_company
from frappe.tests import IntegrationTestCase

from next_pms.setup import install_custom_fields
from next_pms.tests.utils import make_employee
from next_pms.timesheet.api.timesheet import get_timesheet_data
from next_pms.timesheet.api.timesheet import save as save_timesheet
from next_pms.timesheet.api.utils import get_holidays

EMPLOYEE_USER = "personal-status-filter-employee@example.com"
PROJECT_NAME = "Personal Status Filter Project"
TASK_SUBJECT = "Personal Status Filter Task"

# Three Monday-first weeks, newest first. Only the middle one has time logged.
EMPTY_WEEK_MON, LOGGED_WEEK_MON, OLDEST_WEEK_MON = "2026-09-14", "2026-09-07", "2026-08-31"
LOGGED_DAY = LOGGED_WEEK_MON
QUERY_START = "2026-09-16"


class TestPersonalStatusFilter(IntegrationTestCase):
    """A week with nothing logged reads "Not Submitted" on the personal timesheet, so the
    "Not Submitted" filter has to return it even though filtered requests skip empty weeks."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        install_custom_fields()
        company = get_default_company()

        cls.previous_first_day = frappe.db.get_default("first_day_of_the_week")
        frappe.db.set_default("first_day_of_the_week", "Monday")

        cls.employee = make_employee(EMPLOYEE_USER, company=company, leave_approver="Administrator")

        if not frappe.db.exists("Project", {"project_name": PROJECT_NAME}):
            frappe.get_doc(
                {
                    "doctype": "Project",
                    "project_name": PROJECT_NAME,
                    "company": company,
                    "custom_billing_type": "Non-Billable",
                }
            ).insert(ignore_permissions=True)
        cls.project = frappe.db.get_value("Project", {"project_name": PROJECT_NAME})

        if not frappe.db.exists("Task", {"subject": TASK_SUBJECT}):
            frappe.get_doc({"doctype": "Task", "subject": TASK_SUBJECT, "project": cls.project}).insert(
                ignore_permissions=True
            )
        cls.task = frappe.db.get_value("Task", {"subject": TASK_SUBJECT})

        frappe.clear_cache()
        get_holidays.clear_cache()

    @classmethod
    def tearDownClass(cls):
        frappe.db.set_default("first_day_of_the_week", cls.previous_first_day)
        frappe.db.commit()  # nosemgrep the default lives outside the per-test transaction
        super().tearDownClass()

    def setUp(self):
        super().setUp()
        frappe.set_user("Administrator")
        for name in frappe.get_all("Timesheet", filters={"employee": self.employee}, pluck="name"):
            frappe.delete_doc("Timesheet", name, force=True, ignore_permissions=True, ignore_on_trash=True)
        save_timesheet(date=LOGGED_DAY, description="Logged work", task=self.task, hours=2, employee=self.employee)

    def weeks(self, **kwargs):
        res = get_timesheet_data(
            employee=self.employee, start_date=QUERY_START, max_week=3, skip_empty_weeks=True, **kwargs
        )
        return {week["start_date"]: week for week in res["data"].values()}

    def test_not_submitted_filter_returns_empty_weeks(self):
        weeks = self.weeks(approval_status=["Not Submitted"])
        for monday in (EMPTY_WEEK_MON, LOGGED_WEEK_MON, OLDEST_WEEK_MON):
            self.assertIn(monday, {str(start) for start in weeks})
        for week in weeks.values():
            self.assertEqual(week["status"], "Not Submitted")

    def test_search_still_skips_empty_weeks(self):
        weeks = self.weeks(approval_status=["Not Submitted"], search=TASK_SUBJECT)
        self.assertEqual({str(start) for start in weeks}, {LOGGED_WEEK_MON})

    def test_other_status_filter_still_skips_empty_weeks(self):
        self.assertEqual(self.weeks(approval_status=["Approved"]), {})

    def test_not_submitted_with_other_status_reports_older_weeks(self):
        # The one-week page holds only the empty week. The logged week below it reads "Not
        # Submitted" too, so the page must report more even with "Approval Pending" also selected.
        res = get_timesheet_data(
            employee=self.employee,
            start_date=QUERY_START,
            max_week=1,
            skip_empty_weeks=True,
            approval_status=["Not Submitted", "Approval Pending"],
        )
        self.assertEqual([str(week["start_date"]) for week in res["data"].values()], [EMPTY_WEEK_MON])
        self.assertTrue(res["has_more"])
