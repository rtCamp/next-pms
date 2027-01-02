from unittest.mock import patch

import frappe

from next_pms.project_currency.billing_rate import BILLING_RATE_COST_MULTIPLIER
from next_pms.resource_management.api.allocation import (
    AllocationPayload,
    get_employee_availability,
    get_over_allocated_dates,
    handle_allocation,
)
from next_pms.tests.project_currency.overrides.fixtures import (
    COMPANY,
    CTC_INR,
    DATE,
    EMPLOYEE_USER,
    INR_CUSTOMER,
    NEXT_WEEK,
    OverrideTestCase,
    capture_costing,
    delete_timesheets_of,
)
from next_pms.tests.utils import make_employee
from next_pms.timesheet.api.employee import get_employee_working_hours, read_employee_working_hours
from next_pms.timesheet.api.team import _approve_or_reject_timesheet
from next_pms.timesheet.api.timesheet import get_timesheet_data
from next_pms.timesheet.utils.constant import EMP_WOKING_DETAILS

ENGINEERING_MANAGER = "working-hours-em@example.com"
PROJECT_MANAGER = "working-hours-pm@example.com"
PART_TIMER = "working-hours-part-timer@example.com"
FULL_TIMER = EMPLOYEE_USER

# Nobody works the same hours, so a result shows whose were used.
HOURS = {
    ENGINEERING_MANAGER: {"working_hour": 30, "working_frequency": "Per Week"},
    PROJECT_MANAGER: {"working_hour": 35, "working_frequency": "Per Week"},
    PART_TIMER: {"working_hour": 20, "working_frequency": "Per Week"},
    FULL_TIMER: {"working_hour": 8, "working_frequency": "Per Day"},
}

# 192000 / 12 months / 80 monthly hours (20 h "Per Week")
PART_TIMER_HOURLY_COST = 200


class TestEmployeeWorkingHours(OverrideTestCase):
    """An engineering manager (Projects User) works with people who don't report to them: what the
    app works out for those people must use their hours, and the endpoint must keep them private."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.employees = {FULL_TIMER: cls.employee}
        for user in (ENGINEERING_MANAGER, PROJECT_MANAGER, PART_TIMER):
            cls.employees[user] = make_employee(
                user,
                company=COMPANY,
                ctc=CTC_INR,
                salary_currency="INR",
                custom_working_hours=HOURS[user]["working_hour"],
                custom_work_schedule=HOURS[user]["working_frequency"],
                reports_to=cls.employees.get(PROJECT_MANAGER),
            )
        frappe.get_doc("User", ENGINEERING_MANAGER).add_roles("Projects User")
        frappe.get_doc("User", PROJECT_MANAGER).add_roles("Projects Manager")
        cls.part_timer = cls.employees[PART_TIMER]
        cls.forget_working_hours()

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        cls.forget_working_hours()

    @classmethod
    def forget_working_hours(cls):
        frappe.cache().hdel(EMP_WOKING_DETAILS, list(cls.employees.values()))

    def setUp(self):
        super().setUp()
        delete_timesheets_of(self.part_timer)
        frappe.db.delete("Resource Allocation", {"employee": ["in", list(self.employees.values())]})
        self.project = self.make_project(custom_project_manager=ENGINEERING_MANAGER).name

    def tearDown(self):
        frappe.set_user("Administrator")
        super().tearDown()

    def act_as(self, user):
        frappe.set_user(user)
        frappe.local.request_cache.clear()

    def log_time(self, hours):
        task = self.make_task(self.project).name
        frappe.db.set_value("Task", task, "custom_is_billable", 1)
        rows = [{"hours": hours, "is_billable": 1}]
        return self.make_timesheet(self.project, task, rows, employee=self.part_timer).name

    def test_availability_uses_the_booked_persons_hours(self):
        self.act_as(ENGINEERING_MANAGER)

        for user, daily_hours in {PART_TIMER: 4, FULL_TIMER: 8}.items():
            with self.subTest(user):
                availability = get_employee_availability(self.employees[user], DATE, DATE)
                self.assertEqual(availability["daily_working_hours"], daily_hours)

    def test_over_allocation_uses_the_booked_persons_hours(self):
        self.act_as(ENGINEERING_MANAGER)

        for user, excess_hours in {PART_TIMER: 4, FULL_TIMER: 0}.items():
            with self.subTest(user):
                over_allocated = get_over_allocated_dates(self.employees[user], DATE, DATE, hours_per_day=8)
                self.assertEqual(over_allocated["total_excess_hours"], excess_hours)

    def test_saved_allocation_costs_the_same_whoever_books(self):
        for user, date in {PROJECT_MANAGER: DATE, ENGINEERING_MANAGER: NEXT_WEEK}.items():
            with self.subTest(user):
                self.act_as(user)
                allocation = handle_allocation(
                    AllocationPayload(
                        doctype="Resource Allocation",
                        employee=self.part_timer,
                        customer=INR_CUSTOMER,
                        project=self.project,
                        allocation_start_date=date,
                        allocation_end_date=date,
                        hours_allocated_per_day=4,
                        include_weekends=False,
                    )
                )

                cost = frappe.db.get_value(
                    "Resource Allocation", allocation.name, ["hourly_cost_rate", "total_cost"], as_dict=True
                )
                self.assertEqual(
                    cost, {"hourly_cost_rate": PART_TIMER_HOURLY_COST, "total_cost": 4 * PART_TIMER_HOURLY_COST}
                )

    def test_approving_a_timesheet_keeps_its_cost(self):
        timesheet = self.log_time(hours=4)

        self.act_as(ENGINEERING_MANAGER)
        # The manager may only save recent days, so that check sees the timesheet's day as today.
        # The job commits, which would leave this test's records on the site.
        with (
            patch("next_pms.timesheet.doc_events.timesheet.today", return_value=DATE),
            capture_costing(),
            patch.object(frappe.db, "commit"),
            patch.object(frappe.db, "begin"),
        ):
            _approve_or_reject_timesheet(
                timesheets=[frappe._dict(name=timesheet, start_date=DATE)],
                status="Approved",
                employee=self.part_timer,
                dates=[DATE],
                project=self.project,
            )

        approved = frappe.db.get_value(
            "Timesheet", timesheet, ["docstatus", "total_costing_amount", "total_billable_amount"], as_dict=True
        )
        cost = 4 * PART_TIMER_HOURLY_COST
        self.assertEqual(
            approved,
            {
                "docstatus": 1,
                "total_costing_amount": cost,
                "total_billable_amount": cost * BILLING_RATE_COST_MULTIPLIER,
            },
        )

    def test_timesheet_page_shows_the_members_hours(self):
        self.log_time(hours=4)
        self.act_as(ENGINEERING_MANAGER)

        page = get_timesheet_data(employee=self.part_timer, start_date=DATE, max_week=1)

        self.assertEqual({key: page[key] for key in HOURS[PART_TIMER]}, HOURS[PART_TIMER])

    def test_endpoint_answers_with_own_hours_for_someone_out_of_scope(self):
        for user in (ENGINEERING_MANAGER, FULL_TIMER):
            with self.subTest(user):
                self.act_as(user)
                self.assertEqual(get_employee_working_hours(self.part_timer), HOURS[user])

    def test_endpoint_answers_with_the_employees_hours_in_scope(self):
        for user in (PROJECT_MANAGER, PART_TIMER):
            with self.subTest(user):
                self.act_as(user)
                self.assertEqual(get_employee_working_hours(self.part_timer), HOURS[PART_TIMER])

    def test_guest_cannot_call_the_endpoint(self):
        frappe.set_user("Guest")

        self.assertRaises(frappe.PermissionError, frappe.is_whitelisted, get_employee_working_hours)

    def test_unchecked_lookup_is_not_an_endpoint(self):
        self.assertNotIn(read_employee_working_hours, frappe.whitelisted)
