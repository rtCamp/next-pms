"""How the project pickers search projects. The allocation dialog searches `get_projects` with an
employee; the Add time and Add task pickers search `frappe.client.get_list` with the boot's
`global_filters.project`. Both send the typed text as name / project_name LIKE or_filters."""

import json
from unittest.mock import patch

import frappe
from erpnext import get_default_company
from frappe.client import get_list as client_get_list
from frappe.tests import IntegrationTestCase

from next_pms.tests.utils import make_employee
from next_pms.timesheet.api.project import get_projects

CUSTOMER = "Project Search Customer"
EMPLOYEE_USER = "project-search-employee@example.com"
OTHER_USER = "project-search-other@example.com"
PROJECTS_USER = "project-search-projects-user@example.com"
CONTRACTOR_USER = "project-search-contractor@example.com"
LONE_CONTRACTOR = "project-search-lone-contractor@example.com"
BULK_PROJECTS = 13

# What the allocation dialog adds to every search.
ALLOCATABLE = [["status", "!=", "Cancelled"], ["is_active", "=", "Yes"]]


def boot_page():
    return frappe.get_module("next_pms.www.next-pms.index")


def _or_filters(query):
    """The or_filters the project pickers send for the typed text."""
    return [
        ["Project", "name", "like", f"%{query}%"],
        ["Project", "project_name", "like", f"%{query}%"],
    ]


class TestProjectSearch(IntegrationTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.company = get_default_company()
        cls.customer = cls._make_customer()
        cls.alpha_one = cls._make_project("zqpx Alpha One", customer=cls.customer)
        cls.alpha_two = cls._make_project("zqpx Alpha Two")
        cls.beta = cls._make_project("zqpx Beta")
        cls.hidden = cls._make_project("zqpx Alpha Hidden")
        cls.everyone = cls._make_project("zqpx Everyone")
        cls.done = cls._make_project("zqpx Alpha Done", status="Completed")
        cls.cancelled = cls._make_project("zqpx Alpha Cancelled", status="Cancelled")
        cls.inactive = cls._make_project("zqpx Alpha Inactive", is_active="No")
        cls.ours = sorted(
            [cls.alpha_one, cls.alpha_two, cls.beta, cls.hidden, cls.everyone, cls.done, cls.cancelled, cls.inactive]
        )
        cls.bulk = [cls._make_project(f"zqpx Zbulk {i:02d}") for i in range(BULK_PROJECTS)]

        for user in (EMPLOYEE_USER, OTHER_USER, PROJECTS_USER, CONTRACTOR_USER, LONE_CONTRACTOR):
            make_employee(user, company=cls.company, leave_approver="Administrator")
        frappe.get_doc("User", PROJECTS_USER).add_roles("Projects User")
        if not frappe.db.exists("Role", "Contractor"):
            frappe.get_doc({"doctype": "Role", "role_name": "Contractor", "desk_access": 1}).insert()
        for user in (CONTRACTOR_USER, LONE_CONTRACTOR):
            frappe.get_doc("User", user).add_roles("Contractor")
        cls.employee = frappe.db.get_value("Employee", {"user_id": EMPLOYEE_USER})
        cls.other = frappe.db.get_value("Employee", {"user_id": OTHER_USER})
        cls.contractor = frappe.db.get_value("Employee", {"user_id": CONTRACTOR_USER})

        for project in (cls.alpha_one, cls.alpha_two, cls.done, cls.cancelled, cls.inactive):
            cls._share(project, EMPLOYEE_USER)
        cls._share(cls.beta, OTHER_USER)
        cls._share(cls.alpha_one, CONTRACTOR_USER)
        cls._share(cls.everyone, everyone=1)

    @classmethod
    def _make_customer(cls):
        existing = frappe.db.get_value("Customer", {"customer_name": CUSTOMER})
        if existing:
            return existing
        return (
            frappe.get_doc(
                {
                    "doctype": "Customer",
                    "customer_name": CUSTOMER,
                    "customer_type": "Company",
                    "default_currency": frappe.get_cached_value("Company", cls.company, "default_currency"),
                }
            )
            .insert(ignore_permissions=True)
            .name
        )

    @classmethod
    def _make_project(cls, project_name, customer=None, **values):
        name = frappe.db.get_value("Project", {"project_name": project_name})
        if not name:
            doc = {"doctype": "Project", "project_name": project_name, "company": cls.company}
            name = frappe.get_doc(doc).insert(ignore_permissions=True).name
        values = {"customer": customer, "status": "Open", "is_active": "Yes", **values}
        frappe.db.set_value("Project", name, values, update_modified=False)
        return name

    @staticmethod
    def _share(project, user=None, everyone=0):
        frappe.share.add_docshare(
            "Project", project, user, read=1, everyone=everyone, flags={"ignore_share_permission": True}
        )

    def tearDown(self):
        frappe.set_user("Administrator")

    @staticmethod
    def _names(rows):
        return {row["name"] for row in rows}

    def _search(self, query, **kwargs):
        kwargs.setdefault("limit", 100)
        return get_projects(or_filters=_or_filters(query), fields=["name", "project_name", "customer"], **kwargs)

    def _search_ours(self, query, **kwargs):
        """A search among this class's projects only, whatever else the site holds."""
        return self._search(query, filters=[["name", "in", self.ours]], **kwargs)

    # get_projects: the search text

    def test_search_matches_the_middle_of_the_project_name_ignoring_case(self):
        result = self._search_ours("PHA ON")
        self.assertEqual(self._names(result["data"]), {self.alpha_one})
        self.assertEqual(result["total_count"], 1)

    def test_search_matches_part_of_the_project_id(self):
        result = self._search_ours(self.alpha_one[-4:])
        self.assertEqual(self._names(result["data"]), {self.alpha_one})
        self.assertEqual(result["total_count"], 1)

    def test_or_filters_and_fields_accept_json_strings(self):
        result = get_projects(
            or_filters=json.dumps(_or_filters("zqpx alpha o")),
            fields=json.dumps(["name", "project_name", "customer"]),
        )
        self.assertEqual(
            result["data"],
            [
                {
                    "name": self.alpha_one,
                    "project_name": "zqpx Alpha One",
                    "customer": self.customer,
                    "custom_currency": result["data"][0]["custom_currency"],
                }
            ],
        )

    # get_projects: paging and count

    def test_pages_split_the_full_list(self):
        pages = [
            get_projects(
                filters=[["name", "in", self.ours]],
                or_filters=_or_filters("zqpx"),
                fields=["name"],
                order_by="name asc",
                limit=4,
                start=start,
            )
            for start in (0, 4, 8)
        ]
        self.assertEqual([row.name for page in pages for row in page["data"]], self.ours)
        self.assertEqual([len(page["data"]) for page in pages], [4, 4, 0])
        self.assertEqual([page["has_more"] for page in pages], [True, False, False])
        self.assertEqual([page["total_count"] for page in pages], [8, 8, 8])

    def test_no_limit_returns_every_match_and_no_more(self):
        expected = sorted([*self.ours, *self.bulk])
        result = get_projects(or_filters=_or_filters("zqpx"), fields=["name"], limit=0)
        self.assertEqual(sorted(row.name for row in result["data"]), expected)
        self.assertEqual(result["total_count"], len(expected))
        self.assertFalse(result["has_more"])

    # get_projects: whose projects

    def test_employee_finds_only_projects_shared_with_them(self):
        frappe.set_user(EMPLOYEE_USER)
        result = self._search("zqpx alpha")
        self.assertEqual(
            self._names(result["data"]),
            {self.alpha_one, self.alpha_two, self.done, self.cancelled, self.inactive},
        )
        self.assertEqual(result["total_count"], 5)

    def test_employee_param_keeps_projects_shared_with_that_employee_or_everyone(self):
        frappe.set_user(PROJECTS_USER)
        result = self._search("zqpx", employee=self.employee)
        self.assertEqual(
            self._names(result["data"]),
            {self.alpha_one, self.alpha_two, self.done, self.cancelled, self.inactive, self.everyone},
        )
        self.assertEqual(result["total_count"], 6)

    def test_employee_param_keeps_the_callers_own_limits(self):
        # The contractor's own employee record reaches the everyone share, but a contractor
        # picks only from projects shared with them by name.
        frappe.set_user(CONTRACTOR_USER)
        result = self._search("zqpx", employee=self.contractor)
        self.assertEqual(self._names(result["data"]), {self.alpha_one})
        self.assertEqual(result["total_count"], 1)

    def test_allocation_search_keeps_active_projects_that_are_not_cancelled(self):
        frappe.set_user(PROJECTS_USER)
        result = self._search("zqpx alpha", employee=self.employee, filters=json.dumps(ALLOCATABLE))
        self.assertEqual(self._names(result["data"]), {self.alpha_one, self.alpha_two, self.done})
        self.assertEqual(result["total_count"], 3)

    def test_employee_with_no_matching_shares_gets_nothing(self):
        frappe.set_user(PROJECTS_USER)
        result = self._search("zqpx alpha", employee=self.other)
        self.assertEqual(result["data"], [])
        self.assertEqual(result["total_count"], 0)
        self.assertFalse(result["has_more"])

    def test_employee_cannot_search_another_employees_projects(self):
        frappe.set_user(EMPLOYEE_USER)
        with self.assertRaises(frappe.PermissionError):
            self._search("zqpx", employee=self.other)

    # The Add time / Add task picker: frappe.client.get_list with the boot's project filter

    def _boots(self, user):
        """The boot of the /next-pms page and of the dev server, as `user`. Both build the boot
        from the session, and the page commits, so the session and the commit are stubbed."""
        frappe.set_user(user)
        with (
            patch("frappe.sessions.get", side_effect=lambda: frappe._dict()),
            patch("frappe.sessions.get_csrf_token", return_value="token"),
            patch.object(frappe.db, "commit") as commit,
        ):
            self.assertIs(frappe.db.commit, commit)
            page = boot_page().get_context(frappe._dict()).boot["boot"]
            dev = json.loads(json.loads(boot_page().get_boot()))
        return page, dev

    def _boot_project_filter(self, user):
        page, dev = self._boots(user)
        self.assertEqual(page["global_filters"], dev["global_filters"])
        return dev["global_filters"]["project"]

    def _picker(self, user, query):
        project_filter = self._boot_project_filter(user)
        return client_get_list(
            "Project",
            fields=json.dumps(["name", "project_name", "customer"]),
            filters=json.dumps(project_filter),
            or_filters=json.dumps(_or_filters(query)),
            limit_page_length=20,
        )

    def test_boot_project_filter_is_empty_for_users_who_see_every_project(self):
        self.assertEqual(self._boot_project_filter(PROJECTS_USER), [])

    def test_boot_project_filter_holds_a_contractors_own_shares(self):
        [[field, operator, names]] = self._boot_project_filter(CONTRACTOR_USER)
        self.assertEqual((field, operator), ("name", "in"))
        self.assertIn(self.alpha_one, names)
        self.assertNotIn(self.everyone, names)

    def test_boot_project_filter_matches_nothing_for_a_contractor_without_shares(self):
        self.assertEqual(self._boot_project_filter(LONE_CONTRACTOR), [["name", "in", [""]]])

    def test_picker_search_for_a_contractor_finds_only_their_projects(self):
        self.assertEqual(self._names(self._picker(CONTRACTOR_USER, "zqpx")), {self.alpha_one})
        self.assertEqual(self._picker(LONE_CONTRACTOR, "zqpx"), [])

    def test_picker_search_for_an_employee_finds_shared_projects(self):
        self.assertEqual(
            self._names(self._picker(EMPLOYEE_USER, "zqpx alpha")),
            {self.alpha_one, self.alpha_two, self.done, self.cancelled, self.inactive},
        )

    def test_picker_search_matches_name_and_id(self):
        self.assertEqual(self._names(self._picker(PROJECTS_USER, "zqpx beta")), {self.beta})
        self.assertIn(self.beta, self._names(self._picker(PROJECTS_USER, self.beta)))
