"""How the task picker and the Tasks page search tasks with `get_task_list`: the search text, the
default ranking, paging and counts, the row shape and which projects a user's search reaches."""

import json
from unittest.mock import patch

import frappe
from erpnext import get_default_company
from frappe.permissions import add_user_permission
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, getdate, now_datetime, today

from next_pms.tests.utils import make_employee
from next_pms.timesheet.api.task import get_task_list
from next_pms.timesheet.api.timesheet import save

CUSTOMER = "Task Search Customer"
EMPLOYEE_USER = "task-search-employee@example.com"
OTHER_USER = "task-search-other@example.com"
CONTRACTOR_USER = "task-search-contractor@example.com"
RESTRICTED_PM = "task-search-restricted-pm@example.com"
GITHUB_FIELD = "custom_github_issue_link"
BULK_PROJECTS = 25

# Ranking fixtures in one project, by subject: (status, liked by, time logged on it).
# Time logs: "recent" twice today by the employee; "backdated" today for a day a month ago;
# "six days" and "eight days" entered that long ago; "other" by another user; "for them" entered
# by Administrator on the employee's timesheet.
RANK = {
    "zqsxrank recent liked": ("Completed", [EMPLOYEE_USER], "recent"),
    "zqsxrank recent": ("Completed", None, "recent"),
    "zqsxrank backdated": ("Cancelled", None, "backdated"),
    "zqsxrank six days": ("Completed", None, "six days"),
    "zqsxrank liked open": ("Working", [EMPLOYEE_USER], None),
    "zqsxrank liked": ("Completed", [EMPLOYEE_USER], None),
    "zqsxrank many likers": ("Completed", ["someone@example.com", EMPLOYEE_USER], None),
    "zqsxrank open": ("Open", None, None),
    "zqsxrank working": ("Working", None, None),
    "zqsxrank completed": ("Completed", None, None),
    "zqsxrank cancelled": ("Cancelled", None, None),
    "zqsxrank pending review": ("Pending Review", None, None),
    "zqsxrank overdue": ("Overdue", None, None),
    "zqsxrank liked by other": ("Completed", [OTHER_USER], None),
    "zqsxrank similar email": ("Completed", ["x" + EMPLOYEE_USER], None),
    "zqsxrank eight days": ("Completed", None, "eight days"),
    "zqsxrank other user log": ("Completed", None, "other"),
    "zqsxrank for them": ("Completed", None, "for them"),
}
RECENT_LIKED = {"zqsxrank recent liked"}
RECENT = {"zqsxrank recent", "zqsxrank backdated", "zqsxrank six days"}
LIKED_OPEN = {"zqsxrank liked open"}
LIKED = {"zqsxrank liked", "zqsxrank many likers"}
OPEN = {"zqsxrank open", "zqsxrank working"}
REST = set(RANK) - RECENT_LIKED - RECENT - LIKED_OPEN - LIKED - OPEN


class MetaWithoutGithubField:
    """Task's meta as on a site without the app that adds the GitHub issue link."""

    def __init__(self, meta):
        self._meta = meta

    def has_field(self, fieldname):
        return fieldname != GITHUB_FIELD and self._meta.has_field(fieldname)

    def __getattr__(self, name):
        return getattr(self._meta, name)


class TestTaskSearch(IntegrationTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.company = get_default_company()
        cls.customer = cls._make_customer()
        cls.has_github_field = frappe.get_meta("Task").has_field(GITHUB_FIELD)

        cls.main = cls._make_project("Task Search Main")
        cls.unshared = cls._make_project("Task Search Unshared")
        cls.everyone = cls._make_project("Task Search Everyone")
        cls.completed = cls._make_project("Task Search Completed")
        cls.cancelled = cls._make_project("Task Search Cancelled")
        cls.rank = cls._make_project("Task Search Rank")
        cls.paging = cls._make_project("Task Search Paging")
        cls.counting = cls._make_project("Task Search Counting")
        cls.bulk = [cls._make_project(f"Task Search Bulk {i:02d}") for i in range(BULK_PROJECTS)]
        cls.deep_project = cls.bulk[-1]

        make_employee(EMPLOYEE_USER, company=cls.company, leave_approver="Administrator")
        make_employee(OTHER_USER, company=cls.company, leave_approver="Administrator")
        make_employee(CONTRACTOR_USER, company=cls.company, leave_approver="Administrator")
        if not frappe.db.exists("Role", "Contractor"):
            frappe.get_doc({"doctype": "Role", "role_name": "Contractor", "desk_access": 1}).insert()
        frappe.get_doc("User", CONTRACTOR_USER).add_roles("Contractor")
        make_employee(RESTRICTED_PM, company=cls.company, leave_approver="Administrator")
        frappe.get_doc("User", RESTRICTED_PM).add_roles("Projects Manager")
        if not frappe.db.exists("User Permission", {"user": RESTRICTED_PM, "allow": "Project"}):
            add_user_permission("Project", cls.main, RESTRICTED_PM, applicable_for="Project")

        for project in (cls.main, cls.completed, cls.cancelled, cls.rank, *cls.bulk):
            cls._share(project, EMPLOYEE_USER)
        cls._share(cls.rank, OTHER_USER)
        cls._share(cls.main, CONTRACTOR_USER)
        cls._share(cls.everyone, everyone=1)

        cls.alpha = cls._make_task(
            "zqsx Alpha login page",
            cls.main,
            description="Login page work",
            priority="High",
            exp_start_date="2026-12-01",
            exp_end_date="2026-12-31",
            expected_time=6,
        )
        cls._set(cls.alpha, {"_liked_by": json.dumps(["someone@example.com"]), "actual_time": 2.5})
        cls.bravo = cls._make_task("zqsx Bravo push service", cls.main)
        cls.charlie = cls._make_task("zqsx Charlie sync", cls.main)
        cls.both = cls._make_task("zqsxboth in the subject", cls.main)
        cls.snake = cls._make_task("zqsx_snake_case task", cls.main)
        if cls.has_github_field:
            cls._set(cls.charlie, GITHUB_FIELD, "https://github.com/acme/zqsxrepo/issues/42")
            cls._set(cls.both, GITHUB_FIELD, "https://github.com/acme/zqsxboth/issues/1")
        cls.twin = cls._make_task("zqsx Alpha unshared twin", cls.unshared)
        cls.everyone_task = cls._make_task("zqsx everyone task", cls.everyone)
        cls.completed_task = cls._make_task("zqsx task in a completed project", cls.completed)
        cls.cancelled_task = cls._make_task("zqsx task in a cancelled project", cls.cancelled)
        # Set after the tasks go in: inserting a task recalculates its project's status.
        frappe.db.set_value("Project", cls.completed, "status", "Completed", update_modified=False)
        frappe.db.set_value("Project", cls.cancelled, "status", "Cancelled", update_modified=False)
        cls.deep = cls._make_task("zqsxdeep only match", cls.deep_project)
        cls.self_named = cls._make_task("zqsxself", cls.bulk[0])
        cls._set(cls.self_named, "subject", f"zqsxself {cls.self_named}")

        cls.pages = [cls._make_task(f"zqsxpage {i}", cls.paging) for i in range(1, 7)]
        for name in cls.pages[3:]:
            cls._set(name, "status", "Completed")

        cls.counted = {
            subject: cls._make_task(subject, cls.counting, status=status)
            for subject, status in (
                ("zqsxcount kept 1", "Working"),
                ("zqsxcount kept 2", "Completed"),
                ("zqsxcount kept 3", "Working"),
                ("zqsxcount filtered out", "Working"),
                ("zqsxcount cancelled", "Working"),
                ("zqsx not a count match", "Working"),
            )
        }
        cls._set(cls.counted["zqsxcount cancelled"], "status", "Cancelled")
        cls.count_elsewhere = cls._make_task("zqsxcount in another project", cls.bulk[1])

        cls.ranked = {subject: cls._make_task(subject, cls.rank) for subject in RANK}
        # Ranking fixtures outside the rank project: one the employee can reach, one they can't.
        cls.rank_outside = cls._make_task("zqsxrank outside the project", cls.bulk[2])
        cls.rank_unreachable = cls._make_task("zqsxrank unreachable", cls.unshared)
        cls._log_rank_time()
        for subject, (status, liked_by, _log) in RANK.items():
            cls._set(cls.ranked[subject], "status", status)
            if liked_by:
                cls._set(cls.ranked[subject], "_liked_by", json.dumps(liked_by))
        for task in (cls.rank_outside, cls.rank_unreachable):
            cls._set(task, "_liked_by", json.dumps([EMPLOYEE_USER]))
        # The bulk project with the only "deep" task is made the oldest, so it comes last in any
        # project listing ordered by time. Done last, since adding a task touches its project.
        for field in ("creation", "modified"):
            frappe.db.set_value("Project", cls.deep_project, field, "2000-01-01 00:00:00", update_modified=False)
        frappe.clear_cache()

    @classmethod
    def _log_rank_time(cls):
        employee = frappe.db.get_value("Employee", {"user_id": EMPLOYEE_USER})
        other = frappe.db.get_value("Employee", {"user_id": OTHER_USER})
        logs = {subject: log for subject, (_s, _l, log) in RANK.items() if log}

        def log_time(user, task, description, emp, date=None):
            frappe.set_user(user)
            save(date=date or today(), description=description, task=task, hours=1, employee=emp)
            frappe.set_user("Administrator")

        # A new timesheet is owned by whoever entered it, and its rows take that owner, so the
        # entry made for the employee goes on a day of its own.
        log_time("Administrator", cls.ranked["zqsxrank for them"], "for them", employee, add_days(today(), -1))
        for subject, log in logs.items():
            if log == "for them":
                continue
            user, emp = (OTHER_USER, other) if log == "other" else (EMPLOYEE_USER, employee)
            log_time(user, cls.ranked[subject], subject, emp)
            if log == "recent":
                log_time(user, cls.ranked[subject], subject + " again", emp)
        log_time(EMPLOYEE_USER, cls.rank_outside, "outside", employee)

        # Stamped after every entry is saved, since a save checks the whole timesheet.
        entered = {"six days": -6, "eight days": -8}
        for subject, log in logs.items():
            for detail in frappe.get_all("Timesheet Detail", filters={"task": cls.ranked[subject]}, pluck="name"):
                if log in entered:
                    stamp = add_days(now_datetime(), entered[log])
                    frappe.db.set_value("Timesheet Detail", detail, "creation", stamp, update_modified=False)
                elif log == "backdated":
                    # Work done a month ago but entered now.
                    start = add_days(now_datetime(), -30)
                    frappe.db.set_value(
                        "Timesheet Detail", detail, {"from_time": start, "to_time": start}, update_modified=False
                    )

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
    def _make_project(cls, project_name):
        return (
            frappe.get_doc(
                {
                    "doctype": "Project",
                    "project_name": project_name,
                    "company": cls.company,
                    "customer": cls.customer,
                    "custom_billing_type": "Non-Billable",
                }
            )
            .insert(ignore_permissions=True)
            .name
        )

    @classmethod
    def _make_task(cls, subject, project, **fields):
        doc = frappe.get_doc({"doctype": "Task", "subject": subject, "project": project, **fields})
        return doc.insert(ignore_permissions=True).name

    @staticmethod
    def _set(task, field, value=None):
        frappe.db.set_value("Task", task, field, value, update_modified=False)

    @staticmethod
    def _share(project, user=None, everyone=0):
        frappe.share.add_docshare(
            "Project", project, user, read=1, everyone=everyone, flags={"ignore_share_permission": True}
        )

    def tearDown(self):
        frappe.set_user("Administrator")

    @staticmethod
    def _names(result):
        return [row["name"] for row in result["task"]]

    @staticmethod
    def _subjects(result):
        return [row["subject"] for row in result["task"]]

    def _search(self, search, **kwargs):
        kwargs.setdefault("page_length", 100)
        return get_task_list(search=search, **kwargs)

    # Search text

    def test_search_matches_the_middle_of_the_subject(self):
        result = self._search("pha logi", projects=[self.main])
        self.assertEqual(self._names(result), [self.alpha])
        self.assertEqual(result["total_count"], 1)

    def test_search_matches_the_whole_task_id(self):
        result = self._search(self.alpha, projects=[self.main])
        self.assertEqual(self._names(result), [self.alpha])

    def test_search_matches_part_of_the_task_id(self):
        result = self._search(self.alpha[-5:], projects=[self.main])
        self.assertEqual(self._names(result), [self.alpha])
        self.assertEqual(result["total_count"], 1)

    def test_search_matches_the_github_issue_link(self):
        if not self.has_github_field:
            self.skipTest(f"Task has no {GITHUB_FIELD} on this site")
        result = self._search("zqsxrepo/issues", projects=[self.main])
        self.assertEqual(self._names(result), [self.charlie])
        self.assertEqual(result["total_count"], 1)

    def test_search_without_the_github_field_still_matches_subjects(self):
        real_get_meta = frappe.get_meta

        def get_meta(doctype, *args, **kwargs):
            meta = real_get_meta(doctype, *args, **kwargs)
            return MetaWithoutGithubField(meta) if doctype == "Task" else meta

        with patch("frappe.get_meta", side_effect=get_meta):
            by_link = self._search("zqsxrepo", projects=[self.main])
            by_subject = self._search("Charlie sync", projects=[self.main])
        self.assertEqual(by_link["task"], [])
        self.assertEqual(by_link["total_count"], 0)
        self.assertEqual(self._names(by_subject), [self.charlie])

    def test_search_ignores_case(self):
        self.assertEqual(self._names(self._search("ZQSX ALPHA LOGIN", projects=[self.main])), [self.alpha])

    def test_search_with_an_underscore_finds_the_literal_text(self):
        self.assertEqual(self._names(self._search("zqsx_snake", projects=[self.main])), [self.snake])

    def test_a_task_matching_on_several_fields_is_listed_and_counted_once(self):
        # Its subject holds its own ID, so the ID search matches both name and subject.
        result = self._search(self.self_named, projects=[self.bulk[0]])
        self.assertEqual(self._names(result), [self.self_named])
        self.assertEqual(result["total_count"], 1)

    def test_a_task_matching_on_subject_and_github_link_is_listed_and_counted_once(self):
        if not self.has_github_field:
            self.skipTest(f"Task has no {GITHUB_FIELD} on this site")
        result = self._search("zqsxboth", projects=[self.main])
        self.assertEqual(self._names(result), [self.both])
        self.assertEqual(result["total_count"], 1)

    def test_search_without_a_match_returns_nothing(self):
        result = self._search("zqsx-matches-nothing", projects=[self.main])
        self.assertEqual(result, {"task": [], "total_count": 0, "has_more": False})

    def test_empty_search_is_no_search(self):
        empty = self._search("", projects=[self.main])
        none = self._search(None, projects=[self.main])
        self.assertEqual(sorted(self._names(empty)), sorted(self._names(none)))
        self.assertEqual(empty["total_count"], none["total_count"])
        self.assertEqual(empty["total_count"], 5)

    # Default ranking: recent, then liked, then open

    def _ranked_groups(self, result, *sizes):
        subjects = self._subjects(result)
        groups, start = [], 0
        for size in sizes:
            groups.append(set(subjects[start : start + size]))
            start += size
        groups.append(set(subjects[start:]))
        return groups

    def test_ranking_fixtures(self):
        # Open is saved as Working, so the "open" fixture is set in the database directly.
        statuses = dict(
            frappe.get_all("Task", filters={"project": self.rank}, fields=["subject", "status"], as_list=True)
        )
        self.assertEqual(statuses, {subject: status for subject, (status, _l, _g) in RANK.items()})
        employee = frappe.db.get_value("Employee", {"user_id": EMPLOYEE_USER})
        timesheet = frappe.db.get_value("Timesheet Detail", {"task": self.ranked["zqsxrank for them"]}, "parent")
        self.assertEqual(
            frappe.db.get_value("Timesheet", timesheet, ["employee", "owner"]), (employee, "Administrator")
        )

    def test_recent_then_liked_then_open_tasks_come_first(self):
        frappe.set_user(EMPLOYEE_USER)
        result = self._search("zqsxrank", projects=[self.rank], filter_recent=1)
        self.assertEqual(
            self._ranked_groups(result, 1, 3, 1, 2, 2),
            [RECENT_LIKED, RECENT, LIKED_OPEN, LIKED, OPEN, REST],
        )
        self.assertEqual(len(result["task"]), len(RANK))
        self.assertEqual(result["total_count"], len(RANK))

    def test_without_filter_recent_recent_tasks_get_no_boost(self):
        frappe.set_user(EMPLOYEE_USER)
        result = self._search("zqsxrank", projects=[self.rank])
        self.assertEqual(
            self._ranked_groups(result, 1, 3, 2),
            [LIKED_OPEN, LIKED | RECENT_LIKED, OPEN, REST | RECENT],
        )

    def test_recent_means_time_this_user_entered_in_the_last_week(self):
        frappe.set_user(OTHER_USER)
        result = self._search("zqsxrank", projects=[self.rank], filter_recent=1)
        # The other user's own likes rank next, then the open tasks.
        self.assertEqual(
            self._ranked_groups(result, 1, 1, 3)[:3],
            [{"zqsxrank other user log"}, {"zqsxrank liked by other"}, OPEN | LIKED_OPEN],
        )

    def test_ranking_does_not_bring_back_tasks_the_search_excludes(self):
        frappe.set_user(EMPLOYEE_USER)
        by_subject = self._search("zqsxrank liked by", projects=[self.rank], filter_recent=1)
        self.assertEqual(self._subjects(by_subject), ["zqsxrank liked by other"])
        by_status = self._search("zqsxrank", projects=[self.rank], filter_recent=1, status=["Working"])
        self.assertEqual(set(self._subjects(by_status)), {"zqsxrank working", "zqsxrank liked open"})
        self.assertEqual(by_status["total_count"], 2)

    def test_ranking_does_not_bring_back_tasks_of_other_projects(self):
        frappe.set_user(EMPLOYEE_USER)
        in_rank = self._search("zqsxrank", projects=[self.rank], filter_recent=1)
        self.assertNotIn(self.rank_outside, self._names(in_rank))
        everywhere = self._search("zqsxrank", filter_recent=1)
        self.assertEqual(set(self._names(everywhere)), {*self.ranked.values(), self.rank_outside})
        self.assertEqual(everywhere["total_count"], len(RANK) + 1)
        self.assertEqual(self._names(everywhere)[0], self.rank_outside)

    def test_first_small_page_holds_the_top_ranked_task(self):
        frappe.set_user(EMPLOYEE_USER)
        result = self._search("zqsxrank", projects=[self.rank], filter_recent=1, page_length=1)
        self.assertEqual(self._subjects(result), ["zqsxrank recent liked"])
        self.assertTrue(result["has_more"])
        self.assertEqual(result["total_count"], len(RANK))

    def test_tasks_ranked_alike_come_in_task_id_order_on_every_page(self):
        frappe.set_user(EMPLOYEE_USER)
        full = self._names(self._search("zqsxrank", projects=[self.rank], filter_recent=1))
        rest = [name for name in full if name in {self.ranked[subject] for subject in REST}]
        self.assertEqual(rest, sorted(rest))
        pages = [
            self._names(self._search("zqsxrank", projects=[self.rank], filter_recent=1, page_length=4, start=start))
            for start in range(0, len(RANK), 4)
        ]
        self.assertEqual([name for page in pages for name in page], full)

    def test_order_by_replaces_the_ranking(self):
        frappe.set_user(EMPLOYEE_USER)
        result = self._search("zqsxrank", projects=[self.rank], filter_recent=1, order_by="subject asc")
        self.assertEqual(self._subjects(result), sorted(RANK))

    # Status, paging and count

    def test_status_limits_the_results_and_the_count(self):
        for status in (["Working"], json.dumps(["Working"])):
            result = self._search("zqsxpage", projects=[self.paging], status=status)
            self.assertEqual(sorted(self._subjects(result)), ["zqsxpage 1", "zqsxpage 2", "zqsxpage 3"])
            self.assertEqual(result["total_count"], 3)

    def test_pages_split_the_full_list(self):
        pages = [
            get_task_list(search="zqsxpage", projects=[self.paging], order_by="subject asc", page_length=2, start=start)
            for start in (0, 2, 4, 6)
        ]
        self.assertEqual(
            [self._subjects(page) for page in pages],
            [["zqsxpage 1", "zqsxpage 2"], ["zqsxpage 3", "zqsxpage 4"], ["zqsxpage 5", "zqsxpage 6"], []],
        )
        self.assertEqual([page["has_more"] for page in pages], [True, True, False, False])
        self.assertEqual([page["total_count"] for page in pages], [6, 6, 6, 6])

    def test_pages_sorted_by_a_column_with_ties_never_repeat_or_skip_a_task(self):
        pages = [
            get_task_list(search="zqsxpage", projects=[self.paging], order_by="status desc", page_length=2, start=start)
            for start in (0, 2, 4)
        ]
        self.assertEqual(
            [name for page in pages for name in self._names(page)],
            sorted(self.pages[:3]) + sorted(self.pages[3:]),
        )

    def test_count_follows_search_status_projects_and_filters(self):
        kept = ["zqsxcount kept 1", "zqsxcount kept 2", "zqsxcount kept 3"]
        query = {
            "search": "zqsxcount",
            "projects": [self.counting],
            "status": ["Working", "Completed"],
            "filters": [["subject", "!=", "zqsxcount filtered out"]],
        }
        full = get_task_list(**query, page_length=100)
        self.assertEqual(sorted(self._subjects(full)), kept)
        self.assertEqual(full["total_count"], 3)
        first = get_task_list(**query, page_length=1)
        self.assertEqual(len(first["task"]), 1)
        self.assertEqual(first["total_count"], 3)
        self.assertTrue(first["has_more"])

    def test_count_leaves_out_matches_in_projects_the_user_cannot_reach(self):
        frappe.set_user(EMPLOYEE_USER)
        result = self._search("zqsx Alpha")
        self.assertEqual(self._names(result), [self.alpha])
        self.assertEqual(result["total_count"], 1)

    # Row shape

    def test_rows_carry_what_the_task_picker_and_tasks_page_read(self):
        row = self._search("zqsx Alpha login", projects=[self.main])["task"][0]
        self.assertEqual(
            row,
            {
                "name": self.alpha,
                "subject": "zqsx Alpha login page",
                "status": "Working",
                "priority": "High",
                "description": "Login page work",
                "actual_time": 2.5,
                "expected_time": 6,
                "_liked_by": json.dumps(["someone@example.com"]),
                "owner": "Administrator",
                "project": self.main,
                "project_name": "Task Search Main",
                "custom_is_billable": 0,
                "exp_end_date": row["exp_end_date"],
            },
        )
        self.assertEqual(getdate(row["exp_end_date"]), getdate("2026-12-31"))

    def test_fields_adds_task_columns(self):
        for fields in (["exp_start_date", "project_name"], json.dumps(["exp_start_date", "project_name"])):
            row = self._search("zqsx Alpha login", projects=[self.main], fields=fields)["task"][0]
            self.assertEqual(getdate(row["exp_start_date"]), getdate("2026-12-01"))
            self.assertEqual(row["project_name"], "Task Search Main")

    # Which projects a search reaches

    def test_tasks_of_completed_and_cancelled_projects_are_found(self):
        self.assertEqual(frappe.db.get_value("Project", self.completed, "status"), "Completed")
        self.assertEqual(frappe.db.get_value("Project", self.cancelled, "status"), "Cancelled")
        expected = {self.completed_task, self.cancelled_task}
        self.assertEqual(set(self._names(self._search("zqsx task in a"))), expected)
        frappe.set_user(EMPLOYEE_USER)
        self.assertEqual(set(self._names(self._search("zqsx task in a"))), expected)

    def test_projects_limits_the_search(self):
        result = self._search("zqsx Alpha", projects=[self.unshared])
        self.assertEqual(self._names(result), [self.twin])
        self.assertEqual(result["total_count"], 1)

    def test_employee_asking_for_shared_and_unshared_projects_gets_the_shared_ones(self):
        frappe.set_user(EMPLOYEE_USER)
        # The employee can reach tasks matching "zqsx" in other projects too; only main's count.
        result = self._search("zqsx", projects=json.dumps([self.main, self.unshared]))
        self.assertEqual(set(self._names(result)), {self.alpha, self.bravo, self.charlie, self.both, self.snake})
        self.assertEqual(result["total_count"], 5)

    def test_empty_projects_is_no_project_limit(self):
        frappe.set_user(EMPLOYEE_USER)
        omitted = self._search("zqsx")
        self.assertIn(self.completed_task, self._names(omitted))
        for projects in ([], "[]"):
            result = self._search("zqsx", projects=projects)
            self.assertEqual(sorted(self._names(result)), sorted(self._names(omitted)))
            self.assertEqual(result["total_count"], omitted["total_count"])

    def test_contractor_searches_only_projects_shared_with_them(self):
        frappe.set_user(CONTRACTOR_USER)
        self.assertEqual(self._names(self._search("zqsx Alpha")), [self.alpha])
        self.assertEqual(self._search("zqsx everyone")["task"], [])

    def test_user_permission_on_project_limits_the_search(self):
        frappe.set_user(RESTRICTED_PM)
        result = self._search("zqsx Alpha")
        self.assertEqual(self._names(result), [self.alpha])
        self.assertEqual(result["total_count"], 1)

    def test_search_reaches_every_shared_project(self):
        frappe.set_user(EMPLOYEE_USER)
        result = self._search("zqsxdeep", page_length=20)
        self.assertEqual(self._names(result), [self.deep])
        self.assertEqual(result["total_count"], 1)
        self.assertEqual(self._names(self._search("zqsxdeep", projects=[self.deep_project])), [self.deep])

    def test_search_reaches_every_project_for_unrestricted_users(self):
        result = self._search("zqsxdeep", page_length=20)
        self.assertEqual(self._names(result), [self.deep])
        self.assertEqual(result["total_count"], 1)
