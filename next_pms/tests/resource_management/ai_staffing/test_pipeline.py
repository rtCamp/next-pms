import json
import unittest
from unittest.mock import patch

import frappe
from erpnext import get_default_company
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days

from next_pms.resource_management.ai_staffing import crm_xt_installed, data, pipeline
from next_pms.resource_management.ai_staffing.pipeline import run_staffing, sync_project_value
from next_pms.resource_management.ai_staffing.review import get_staffing_gaps
from next_pms.resource_management.api.project import get_resource_management_project_view_data
from next_pms.resource_management.api.team import get_resource_management_team_view_data
from next_pms.tests.resource_management.ai_staffing.utils import (
    LAUNCH,
    ORGANIZATION,
    START,
    make_deal,
    make_staff,
    mocked_sheet,
    sow_tabs,
    transaction_kept_open,
)

TABS = sow_tabs({"Sr CMS Dev": ("8", "1"), "QA Engineer": ("4", "1")})


@unittest.skipUnless(crm_xt_installed(), "frappe_crm_xt is not installed")
class TestAIStaffingPipeline(IntegrationTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.wordpress_senior = make_staff("AIS WordPress Senior", "L5 - Senior Software Engineer", ("WordPress",))
        cls.other_senior = make_staff("AIS Other Senior", "L4 - Senior Software Engineer")
        cls.qa = make_staff("AIS QA", "L3 - Quality Engineer")
        cls.staff = {cls.wordpress_senior, cls.other_senior, cls.qa}
        frappe.db.set_single_value("AI Staffing Settings", "enabled", 1)

    def setUp(self):
        # The class rolls back only once, so earlier tests' bookings would make the staff look busy.
        frappe.db.delete("Resource Allocation", {"employee": ["in", list(self.staff)]})
        load_employees = data.active_employees
        only_test_staff = patch.object(
            data, "active_employees", lambda: [e for e in load_employees() if e.name in self.staff]
        )
        only_test_staff.start()
        self.addCleanup(only_test_staff.stop)

    def staff_deal(self, deal: str, tabs=TABS) -> frappe._dict:
        if not frappe.db.exists("AI Staffing Request", deal):
            frappe.get_doc({"doctype": "AI Staffing Request", "deal": deal, "sow_link": "ai-staffing-test"}).insert(
                ignore_permissions=True
            )
        with transaction_kept_open(), mocked_sheet(tabs):
            run_staffing(deal)
        return frappe.db.get_value(
            "AI Staffing Request",
            deal,
            ["status", "project", "error", "summary", "partly_staffed", "unfilled_roles"],
            as_dict=True,
        )

    def make_project(self, name: str, customer: str = "AIS Planning") -> str:
        if not frappe.db.exists("Customer", customer):
            frappe.get_doc({"doctype": "Customer", "customer_name": customer, "default_currency": "USD"}).insert(
                ignore_permissions=True
            )
        values = {"project_name": name, "company": get_default_company(), "customer": customer}
        return frappe.get_doc({"doctype": "Project", **values}).insert(ignore_permissions=True).name

    def use_shared_project(self) -> str:
        project = self.make_project(f"AIS Tentative Planning {frappe.generate_hash(length=6)}")
        frappe.db.set_single_value("AI Staffing Settings", {"use_shared_project": 1, "shared_project": project})
        self.addCleanup(frappe.db.set_single_value, "AI Staffing Settings", "use_shared_project", 0)
        return project

    def allocations(self, project: str) -> list[frappe._dict]:
        return frappe.get_all(
            "Resource Allocation",
            filters={"project": project},
            fields=[
                "name",
                "employee",
                "status",
                "is_ai_created",
                "is_billable",
                "hours_allocated_per_day",
                "ai_allocation_reason",
                "ai_staffing_request",
                "note",
            ],
        )

    def test_staffs_a_deal_into_a_new_project(self):
        deal = make_deal()

        request = self.staff_deal(deal)

        self.assertEqual(request.status, "Allocated", request.error)
        project = frappe.get_doc("Project", request.project)
        self.assertEqual(project.project_name, f"{ORGANIZATION} - {deal}")
        self.assertEqual(project.custom_deal, deal)
        self.assertEqual(project.estimated_costing, 48000)
        self.assertEqual(project.custom_default_hourly_billing_rate, 100)
        self.assertEqual(frappe.db.get_value("CRM Deal", deal, "custom_project"), project.name)
        self.assertEqual(frappe.db.get_value("Customer", project.customer, "custom_crm_organization"), ORGANIZATION)

        allocations = {a.employee: a for a in self.allocations(project.name)}
        self.assertEqual(set(allocations), {self.wordpress_senior, self.qa})
        senior = allocations[self.wordpress_senior]
        self.assertEqual((senior.status, senior.is_ai_created, senior.is_billable), ("Tentative", 1, 1))
        self.assertTrue(senior.ai_allocation_reason.startswith("Role: Sr CMS Dev\n- L5 - Senior Software Engineer"))
        self.assertNotIn("Margin", senior.ai_allocation_reason)
        self.assertIn("Margin", request.summary)

    def test_an_allocated_deal_is_never_staffed_twice(self):
        deal = make_deal()
        project = self.staff_deal(deal).project

        frappe.db.set_value("AI Staffing Request", deal, "status", "Failed")
        request = self.staff_deal(deal)

        self.assertEqual(request.project, project)
        self.assertEqual(len(self.allocations(project)), 2)
        self.assertEqual(frappe.db.count("Project", {"custom_deal": deal}), 1)

    def test_reuses_the_project_the_won_automation_created(self):
        deal = make_deal()
        customer = frappe.get_doc(
            {"doctype": "Customer", "customer_name": ORGANIZATION, "default_currency": "USD"}
        ).insert(ignore_permissions=True)
        existing = frappe.get_doc(
            {
                "doctype": "Project",
                "project_name": f"Won project {deal}",
                "company": frappe.db.get_value("CRM Deal", deal, "company"),
                "customer": customer.name,
                "custom_deal": deal,
            }
        ).insert(ignore_permissions=True)

        request = self.staff_deal(deal)

        self.assertEqual(request.project, existing.name)
        self.assertEqual(frappe.db.get_value("Project", existing.name, "estimated_costing"), 48000)
        self.assertEqual(len(self.allocations(existing.name)), 2)

    def test_an_unreadable_sheet_fails_the_request_and_creates_nothing(self):
        deal = make_deal()

        request = self.staff_deal(deal, tabs=frappe.ValidationError("Share the sheet with bot@example.com"))

        self.assertEqual(request.status, "Failed")
        self.assertIn("bot@example.com", request.error)
        self.assertFalse(request.project)
        self.assertFalse(frappe.db.exists("Project", {"custom_deal": deal}))

    def test_a_second_deal_does_not_book_hours_the_first_one_holds(self):
        first = self.staff_deal(make_deal()).project
        second = self.staff_deal(make_deal(), tabs=sow_tabs({"Sr CMS Dev": ("8", "1")})).project

        self.assertEqual(
            [a.employee for a in self.allocations(first) if a.hours_allocated_per_day == 8], [self.wordpress_senior]
        )
        self.assertEqual([a.employee for a in self.allocations(second)], [self.other_senior])

    def test_overlapping_allocations_carry_manual_day_edits_but_not_leave(self):
        project = self.staff_deal(make_deal()).project
        name = frappe.db.get_value(
            "Resource Allocation", {"project": project, "employee": self.wordpress_senior}, "name"
        )
        for day, source in ((START, "Manual"), (add_days(START, 1), "Leave")):
            frappe.get_doc(
                {
                    "doctype": "Resource Allocation Extra Entry",
                    "parent": name,
                    "parenttype": "Resource Allocation",
                    "parentfield": "override",
                    "date": day,
                    "hours": 2,
                    "source": source,
                }
            ).insert(ignore_permissions=True)

        bookings = data.allocations_overlapping(START, LAUNCH, exclude_project="another project")

        [booking] = [b for b in bookings if b.name == name]
        self.assertEqual([row.date for row in booking.override], [START])

    def test_value_sync_follows_the_deal_but_never_blanks_the_project(self):
        deal = make_deal()
        project = self.staff_deal(deal).project

        frappe.db.set_value("CRM Deal", deal, "expected_deal_value", 60000)
        sync_project_value(deal)
        self.assertEqual(frappe.db.get_value("Project", project, "estimated_costing"), 60000)

        frappe.db.set_value("CRM Deal", deal, {"expected_deal_value": 0, "deal_value": 0})
        sync_project_value(deal)
        self.assertEqual(frappe.db.get_value("Project", project, "estimated_costing"), 60000)

    def test_a_fully_staffed_run_is_not_flagged(self):
        request = self.staff_deal(make_deal())

        self.assertEqual((request.partly_staffed, request.unfilled_roles), (0, None))
        self.assertEqual(get_staffing_gaps([request.project]), {})

    def test_a_partly_staffed_run_lists_its_unfilled_roles(self):
        tabs = sow_tabs({"Sr CMS Dev": ("8", "3"), "QA Engineer": ("4", "1"), "Designer": ("4", "1")})

        request = self.staff_deal(make_deal(), tabs=tabs)

        self.assertEqual(request.status, "Allocated", request.error)
        self.assertEqual(request.partly_staffed, 1)
        unfilled = [
            {"role": "Sr CMS Dev", "needed": 3, "filled": 2},
            {"role": "Designer", "needed": 1, "filled": 0},
        ]
        self.assertEqual(frappe.parse_json(request.unfilled_roles), unfilled)
        self.assertEqual(get_staffing_gaps([request.project]), {request.project: unfilled})

    def test_the_gaps_stay_until_the_ai_allocations_are_reviewed(self):
        tabs = sow_tabs({"Sr CMS Dev": ("8", "3")})
        project = self.staff_deal(make_deal(), tabs=tabs).project
        allocations = frappe.get_all("Resource Allocation", filters={"project": project}, pluck="name")

        frappe.db.set_value("Resource Allocation", allocations[0], "is_ai_created", 0)
        self.assertIn(project, get_staffing_gaps([project]))

        frappe.db.set_value("Resource Allocation", allocations[1], "is_ai_created", 0)
        self.assertEqual(get_staffing_gaps([project]), {})

    def test_a_run_that_filled_nothing_stays_flagged_until_someone_is_allocated(self):
        request = self.staff_deal(make_deal(), tabs=sow_tabs({"Designer": ("8", "2")}))

        self.assertEqual(request.partly_staffed, 1)
        self.assertEqual(
            get_staffing_gaps([request.project]),
            {request.project: [{"role": "Designer", "needed": 2, "filled": 0}]},
        )

    def test_the_shared_project_holds_a_deals_allocations_and_names_the_deal(self):
        shared = self.use_shared_project()
        deal = make_deal()

        request = self.staff_deal(deal)

        self.assertEqual((request.status, request.project), ("Allocated", shared), request.error)
        allocations = self.allocations(shared)
        self.assertEqual({a.employee for a in allocations}, {self.wordpress_senior, self.qa})
        self.assertEqual({a.ai_staffing_request for a in allocations}, {deal})
        self.assertEqual({a.note for a in allocations}, {f"For deal {ORGANIZATION} - {deal}"})
        self.assertFalse(frappe.db.exists("Project", {"custom_deal": deal}))
        self.assertFalse(frappe.db.get_value("CRM Deal", deal, "custom_project"))

    def test_a_deals_value_never_reaches_the_shared_project(self):
        shared = self.use_shared_project()
        deal = make_deal()
        self.staff_deal(deal)

        frappe.db.set_value("CRM Deal", deal, "expected_deal_value", 60000)
        sync_project_value(deal)

        self.assertEqual(frappe.db.get_value("Project", shared, "estimated_costing"), 0)

    def test_people_held_in_the_shared_project_for_one_deal_are_busy_for_the_next(self):
        shared = self.use_shared_project()
        first, second = make_deal(), make_deal()
        tabs = sow_tabs({"Sr CMS Dev": ("8", "1")})

        self.staff_deal(first, tabs=tabs)
        self.staff_deal(second, tabs=tabs)

        self.assertEqual(
            {a.ai_staffing_request: a.employee for a in self.allocations(shared)},
            {first: self.wordpress_senior, second: self.other_senior},
        )

    def test_bookings_are_read_in_a_transaction_begun_after_the_inputs(self):
        # A run that waited for the lock would otherwise read the bookings as they were before it.
        load_employees, lock_bookings = data.active_employees, pipeline._lock_bookings
        commits = {}

        def employees():
            commits["inputs"] = frappe.db.commit.call_count
            return load_employees()

        def lock():
            commits["lock"] = frappe.db.commit.call_count
            lock_bookings()

        self.use_shared_project()
        with patch.object(data, "active_employees", employees), patch.object(pipeline, "_lock_bookings", lock):
            self.staff_deal(make_deal())

        self.assertGreater(commits["lock"], commits["inputs"])

    def test_an_allocation_without_a_project_keeps_its_employee_busy(self):
        self.use_shared_project()
        self.make_project("AIS Client Work", customer="AIS Client")
        frappe.get_doc(
            {
                "doctype": "Resource Allocation",
                "employee": self.wordpress_senior,
                "customer": "AIS Client",
                "allocation_start_date": START,
                "allocation_end_date": LAUNCH,
                "hours_allocated_per_day": 8,
                "status": "Confirmed",
            }
        ).insert(ignore_permissions=True)

        request = self.staff_deal(make_deal(), tabs=sow_tabs({"Sr CMS Dev": ("8", "1")}))

        self.assertEqual([a.employee for a in self.allocations(request.project)], [self.other_senior])

    def test_the_shared_project_can_hold_one_person_for_two_deals(self):
        shared = self.use_shared_project()
        first, second = make_deal(), make_deal()
        tabs = sow_tabs({"QA Engineer": ("4", "1")})

        self.staff_deal(first, tabs=tabs)
        request = self.staff_deal(second, tabs=tabs)

        self.assertEqual(request.status, "Allocated", request.error)
        self.assertEqual(
            {(a.ai_staffing_request, a.employee) for a in self.allocations(shared)},
            {(first, self.qa), (second, self.qa)},
        )

    def test_the_shared_project_still_rejects_a_second_booking_for_the_same_deal(self):
        shared = self.use_shared_project()
        self.staff_deal(make_deal(), tabs=sow_tabs({"QA Engineer": ("4", "1")}))
        held = frappe.get_doc("Resource Allocation", self.allocations(shared)[0].name)
        by_hand = frappe.copy_doc(held).update({"is_ai_created": 0, "ai_staffing_request": None})

        self.assertRaisesRegex(frappe.ValidationError, "already allocated", frappe.copy_doc(held).insert)
        self.assertRaisesRegex(frappe.ValidationError, "already allocated", by_hand.insert)

    def test_approving_out_of_the_shared_project_needs_the_deals_own_project(self):
        shared = self.use_shared_project()
        deal = make_deal()
        self.staff_deal(deal, tabs=sow_tabs({"QA Engineer": ("4", "1")}))
        own_project = self.make_project(f"AIS Won {deal}", customer="AIS Won Client")
        name = self.allocations(shared)[0].name
        # The setting names another project now, but the first one still only holds plans.
        new_shared = self.use_shared_project()

        for project in (shared, new_shared, None):
            with self.subTest(project=project):
                allocation = frappe.get_doc("Resource Allocation", name)
                allocation.update({"is_ai_created": 0, "project": project})
                self.assertRaisesRegex(frappe.ValidationError, "deal's own project", allocation.save)

        allocation = frappe.get_doc("Resource Allocation", name)
        allocation.update({"is_ai_created": 0, "project": own_project, "customer": "AIS Won Client"}).save()

        self.assertEqual(self.allocations(shared), [])
        self.assertIn(deal, allocation.note)

    def test_a_project_shared_earlier_can_become_a_deals_own(self):
        earlier = self.use_shared_project()
        self.staff_deal(make_deal(), tabs=sow_tabs({"Sr CMS Dev": ("4", "1")}))
        shared = self.use_shared_project()
        self.staff_deal(make_deal(), tabs=sow_tabs({"QA Engineer": ("4", "1")}))

        allocation = frappe.get_doc("Resource Allocation", self.allocations(shared)[0].name)
        allocation.update({"is_ai_created": 0, "project": earlier}).save()

        self.assertIn(allocation.name, [a.name for a in self.allocations(earlier)])

    def test_the_allocation_lists_flag_only_what_the_shared_project_holds(self):
        project = self.use_shared_project()
        self.staff_deal(make_deal(), tabs=sow_tabs({"QA Engineer": ("4", "1")}))
        # The same project then becomes another deal's own.
        frappe.db.set_single_value("AI Staffing Settings", "use_shared_project", 0)
        frappe.db.set_value("Customer", "AIS Planning", "custom_crm_organization", ORGANIZATION)
        self.staff_deal(make_deal(custom_project=project), tabs=sow_tabs({"Sr CMS Dev": ("4", "1")}))

        by_project = get_resource_management_project_view_data(str(START), project_id=json.dumps([project]))["data"]
        by_employee = get_resource_management_team_view_data(str(START), employee_id=json.dumps(list(self.staff)))

        expected = {self.qa: True, self.wordpress_senior: False}
        for allocations in (by_project[0]["project_allocations"].values(), by_employee["resource_allocations"]):
            self.assertEqual({a.employee: a.in_shared_project for a in allocations}, expected)

    def test_a_failed_run_in_the_shared_project_can_be_retried_with_a_project_of_its_own(self):
        shared = self.use_shared_project()
        deal = make_deal()
        with patch.object(data, "allocations_overlapping", side_effect=frappe.ValidationError("Try again")):
            self.assertEqual(self.staff_deal(deal).status, "Failed")

        frappe.db.set_single_value("AI Staffing Settings", "use_shared_project", 0)
        request = self.staff_deal(deal)

        self.assertEqual(request.status, "Allocated", request.error)
        self.assertNotEqual(request.project, shared)
        self.assertEqual(frappe.db.get_value("Project", request.project, "custom_deal"), deal)

    def test_the_shared_project_lists_each_deals_gaps_until_that_deal_is_reviewed(self):
        shared = self.use_shared_project()
        half_filled, unfilled = make_deal(), make_deal()
        self.staff_deal(half_filled, tabs=sow_tabs({"QA Engineer": ("4", "1"), "Designer": ("4", "1")}))
        self.staff_deal(unfilled, tabs=sow_tabs({"Designer": ("8", "2")}))
        half_filled_gap = {"role": f"Designer ({half_filled})", "needed": 1, "filled": 0}
        unfilled_gap = {"role": f"Designer ({unfilled})", "needed": 2, "filled": 0}

        self.assertCountEqual(get_staffing_gaps([shared])[shared], [half_filled_gap, unfilled_gap])

        [allocation] = self.allocations(shared)
        own_project = self.make_project(f"AIS Won {half_filled}")
        frappe.db.set_value("Resource Allocation", allocation.name, {"is_ai_created": 0, "project": own_project})
        self.assertEqual(get_staffing_gaps([shared]), {shared: [unfilled_gap]})
