from unittest.mock import patch

import frappe
from erpnext import get_default_company
from frappe.tests import IntegrationTestCase
from hrms.hr.doctype.leave_application.leave_application import InsufficientLeaveBalanceError

from next_pms.tests.utils import make_employee, make_holiday_list

EMPLOYEE_USER = "leave-balance-test@example.com"
HOLIDAY_LIST = "Leave Balance Test Holiday List"
LEAVE_TYPE = "Leave Balance Test"
NEGATIVE_LEAVE_TYPE = "Leave Balance Test Negative"
LWP_LEAVE_TYPE = "Leave Balance Test LWP"

# Each leave type includes holidays, so a leave's days are its calendar days.
ALLOCATION_FROM, ALLOCATION_TO = "2027-01-01", "2027-12-31"
ALLOCATED = 5


class TestPendingLeaveBalance(IntegrationTestCase):
    """Applications pending approval count against the balance of the next one."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.employee = make_employee(EMPLOYEE_USER, company=get_default_company(), leave_approver="Administrator")

        holiday_list = make_holiday_list(HOLIDAY_LIST, from_date=ALLOCATION_FROM, to_date=ALLOCATION_TO)
        assigned = {"assigned_to": cls.employee, "from_date": ALLOCATION_FROM, "docstatus": 1}
        if not frappe.db.exists("Holiday List Assignment", assigned):
            frappe.get_doc(
                {
                    "doctype": "Holiday List Assignment",
                    "applicable_for": "Employee",
                    "assigned_to": cls.employee,
                    "holiday_list": holiday_list.name,
                    "from_date": ALLOCATION_FROM,
                }
            ).insert(ignore_permissions=True).submit()

        for name, extra in (
            (LEAVE_TYPE, {}),
            (NEGATIVE_LEAVE_TYPE, {"allow_negative": 1}),
            (LWP_LEAVE_TYPE, {"is_lwp": 1}),
        ):
            if not frappe.db.exists("Leave Type", name):
                frappe.get_doc(
                    {"doctype": "Leave Type", "leave_type_name": name, "include_holiday": 1, **extra}
                ).insert()

        for leave_type in (LEAVE_TYPE, NEGATIVE_LEAVE_TYPE):
            allocated = {"employee": cls.employee, "leave_type": leave_type, "docstatus": 1}
            if frappe.db.exists("Leave Allocation", allocated):
                continue
            frappe.get_doc(
                {
                    "doctype": "Leave Allocation",
                    "employee": cls.employee,
                    "leave_type": leave_type,
                    "from_date": ALLOCATION_FROM,
                    "to_date": ALLOCATION_TO,
                    "new_leaves_allocated": ALLOCATED,
                }
            ).insert().submit()

    def setUp(self):
        # The class rolls back once, so applications from one test are visible in the next.
        for leave in frappe.get_all("Leave Application", filters={"employee": self.employee}, pluck="name"):
            frappe.delete_doc("Leave Application", leave, force=1, ignore_permissions=True)
        frappe.clear_messages()

    def _leave(self, from_date, to_date, leave_type=LEAVE_TYPE):
        return frappe.get_doc(
            {
                "doctype": "Leave Application",
                "employee": self.employee,
                "leave_type": leave_type,
                "from_date": from_date,
                "to_date": to_date,
                "description": "pending balance test",
                "leave_approver": "Administrator",
                "status": "Open",
            }
        )

    def _over_book(self):
        """Five days pending, then two more filed as they could be before this check."""
        self._leave("2027-02-01", "2027-02-05").insert()
        with patch("next_pms.timesheet.doc_events.leave_application.validate_pending_leave_balance"):
            return self._leave("2027-02-08", "2027-02-09").insert()

    def test_refuses_days_already_pending(self):
        self._leave("2027-02-01", "2027-02-05").insert()

        with self.assertRaises(InsufficientLeaveBalanceError):
            self._leave("2027-02-08", "2027-02-09").insert()

    def test_allows_what_pending_applications_leave(self):
        self._leave("2027-02-01", "2027-02-03").insert()

        self.assertEqual(self._leave("2027-02-08", "2027-02-09").insert().total_leave_days, 2)

    def test_refuses_moving_an_open_application_onto_more_days(self):
        self._leave("2027-02-01", "2027-02-03").insert()
        leave = self._leave("2027-02-08", "2027-02-09").insert()

        leave.to_date = "2027-02-10"
        with self.assertRaises(InsufficientLeaveBalanceError):
            leave.save()

    def test_rejected_applications_free_their_days(self):
        rejected = self._leave("2027-02-01", "2027-02-05")
        rejected.status = "Rejected"
        rejected.insert()

        self.assertEqual(self._leave("2027-02-08", "2027-02-12").insert().total_leave_days, 5)

    def test_over_booked_applications_can_still_be_edited_and_approved(self):
        over_booked = self._over_book()

        over_booked.description = "edited"
        over_booked.save()

        first = frappe.get_doc(
            "Leave Application", {"employee": self.employee, "from_date": "2027-02-01", "docstatus": 0}
        )
        first.status = "Approved"
        first.save()

    def test_warns_for_a_leave_type_that_allows_a_negative_balance(self):
        self._leave("2027-02-01", "2027-02-05", NEGATIVE_LEAVE_TYPE).insert()

        self._leave("2027-02-08", "2027-02-09", NEGATIVE_LEAVE_TYPE).insert()

        self.assertIn("pending approval", str(frappe.get_message_log()))

    def test_leave_without_pay_is_not_checked(self):
        self._leave("2027-02-01", "2027-02-05").insert()

        self.assertEqual(self._leave("2027-02-08", "2027-02-09", LWP_LEAVE_TYPE).insert().total_leave_days, 2)
