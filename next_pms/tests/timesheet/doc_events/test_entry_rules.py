import frappe
from erpnext import get_default_company
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, getdate, today

from next_pms.setup import install_custom_fields
from next_pms.tests.utils import make_employee
from next_pms.timesheet.api.timesheet import bulk_save

EMPLOYEE_USER = "entry-rules-test-employee@example.com"


class TestEntryRules(IntegrationTestCase):
    """A timesheet written with plain ERPNext code (script, REST, MCP, import) is saved as the
    timesheet page would save it, or refused (#2469)."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        install_custom_fields()
        cls.company = get_default_company()
        cls.employee = make_employee(EMPLOYEE_USER, company=cls.company)
        cls.project = cls.make_project("Entry Rules Test Project")
        cls.other_project = cls.make_project("Entry Rules Test Other Project")
        cls.billable_task = cls.make_task("Entry Rules Billable", cls.project, 1)
        cls.non_billable_task = cls.make_task("Entry Rules Non-Billable", cls.project, 0)
        cls.other_task = cls.make_task("Entry Rules Other", cls.other_project, 0)
        cls.day = today()

    def setUp(self):
        frappe.db.savepoint("entry_rules")
        self.addCleanup(frappe.db.rollback, save_point="entry_rules")
        self.addCleanup(frappe.set_user, "Administrator")

    @classmethod
    def make_project(cls, name):
        return (
            frappe.get_doc({"doctype": "Project", "project_name": name, "company": cls.company})
            .insert(ignore_permissions=True)
            .name
        )

    @classmethod
    def make_task(cls, subject, project, is_billable):
        task = frappe.get_doc({"doctype": "Task", "subject": subject, "project": project}).insert(
            ignore_permissions=True
        )
        # Set after insert: a new task takes the billable flag of its project.
        task.db_set("custom_is_billable", is_billable)
        return task.name

    def entry(self, task, hours=2, day=None, **fields):
        day = day or self.day
        return {
            "task": task,
            "project": self.project,
            "hours": hours,
            "from_time": f"{day} 09:00:00",
            "to_time": f"{day} {9 + (hours or 2):02d}:00:00",
            "description": "Entry rules test",
            **fields,
        }

    def insert(self, *entries, **fields):
        return frappe.get_doc(
            {
                "doctype": "Timesheet",
                "employee": self.employee,
                "company": self.company,
                "time_logs": list(entries),
                **fields,
            }
        ).insert(ignore_permissions=True)

    def assert_refused(self, message, action, *args, **kwargs):
        with self.assertRaises(frappe.ValidationError) as error:
            action(*args, **kwargs)
        self.assertIn(message, str(error.exception))

    def test_billable_flag_comes_from_the_task(self):
        doc = self.insert(
            self.entry(self.billable_task),
            self.entry(self.billable_task, is_billable=0),
            self.entry(self.non_billable_task, is_billable=1),
        )
        self.assertEqual([row.is_billable for row in doc.time_logs], [1, 1, 0])
        self.assertEqual([row.billing_hours for row in doc.time_logs], [2, 2, 0])

    def test_missing_project_hours_and_end_time_are_filled(self):
        doc = self.insert(
            self.entry(self.billable_task, project=None),
            self.entry(self.billable_task, hours=None),
            self.entry(self.billable_task, to_time=None),
            self.entry(self.billable_task, from_time=None),
        )
        self.assertEqual(doc.parent_project, self.project)
        self.assertEqual((getdate(doc.start_date), getdate(doc.end_date)), (getdate(self.day), getdate(self.day)))
        for row in doc.time_logs:
            self.assertEqual((row.project, row.hours, row.to_time), (self.project, 2, row.from_time))

    def test_entry_without_task_is_refused(self):
        self.assert_refused("needs a task", self.insert, self.entry(None))

    def test_timesheet_without_entries_is_refused(self):
        self.assert_refused("at least one time entry in time_logs", self.insert)

    def test_more_than_one_day_or_project_is_refused(self):
        first = self.entry(self.billable_task)
        self.assert_refused(
            "holds one day", self.insert, first, self.entry(self.billable_task, day=add_days(self.day, -1))
        )
        self.assert_refused("holds one project", self.insert, first, self.entry(self.other_task))

    def test_second_timesheet_for_same_day_and_project_is_refused(self):
        self.insert(self.entry(self.billable_task))
        self.assert_refused("already exists", self.insert, self.entry(self.non_billable_task))
        self.insert(self.entry(self.other_task))

    def test_refusal_names_the_api_to_use(self):
        self.assert_refused("bulk_save", self.insert, self.entry(None))
        entries = [
            {"employee": self.employee, "date": self.day, "task": task, "hours": 2, "description": "Test"}
            for task in (self.billable_task, self.non_billable_task, self.other_task)
        ]
        bulk_save(timesheet_entries=entries)
        saved = frappe.get_all(
            "Timesheet", {"employee": self.employee}, ["parent_project", "total_hours"], order_by="total_hours"
        )
        self.assertEqual(
            [(row.parent_project, row.total_hours) for row in saved], [(self.other_project, 2), (self.project, 4)]
        )

    def test_new_timesheet_is_never_approved(self):
        doc = self.insert(self.entry(self.billable_task), custom_approval_status="Approved")
        self.assertEqual(doc.custom_approval_status, "Not Submitted")

    def test_employee_cannot_approve_their_own_timesheet(self):
        doc = self.insert(self.entry(self.billable_task))
        frappe.set_user(EMPLOYEE_USER)
        doc = frappe.get_doc("Timesheet", doc.name)
        doc.custom_approval_status = "Approved"
        doc.save(ignore_permissions=True)
        self.assertEqual(frappe.db.get_value("Timesheet", doc.name, "custom_approval_status"), "Not Submitted")

    def test_changed_entry_follows_the_same_rules(self):
        name = self.insert(self.entry(self.billable_task)).name
        for field, value, message in (
            ("task", self.other_task, "holds one project"),
            ("task", None, "needs a task"),
            ("from_time", f"{add_days(self.day, -1)} 09:00:00", "holds one day"),
        ):
            with self.subTest(field=field, value=value):
                doc = frappe.get_doc("Timesheet", name)
                doc.time_logs[0].set(field, value)
                self.assert_refused(message, doc.save)

    def test_project_change_must_follow_the_task(self):
        name = self.insert(self.entry(self.billable_task)).name
        for rows_too in (True, False):
            with self.subTest(rows_too=rows_too):
                doc = frappe.get_doc("Timesheet", name)
                doc.parent_project = self.other_project
                if rows_too:
                    doc.time_logs[0].project = self.other_project
                self.assert_refused("holds one project", doc.save)

    def test_move_onto_a_project_logged_that_day_is_refused(self):
        name = self.insert(self.entry(self.billable_task)).name
        self.insert(self.entry(self.other_task))
        for dates in ({}, {"start_date": None, "end_date": None}):
            with self.subTest(dates=dates):
                doc = frappe.get_doc("Timesheet", name)
                doc.update({"parent_project": self.other_project, **dates})
                doc.time_logs[0].task = self.other_task
                self.assert_refused("already exists", doc.save)

    def test_new_entry_on_an_amendment_takes_the_task_billable_flag(self):
        doc = self.insert(self.entry(self.billable_task))
        doc.time_logs[0].db_set("is_billable", 0)
        doc = frappe.get_doc("Timesheet", doc.name)
        doc.submit()
        doc = frappe.get_doc("Timesheet", doc.name)
        doc.cancel()
        amended = frappe.copy_doc(doc)
        amended.update({"amended_from": doc.name, "docstatus": 0})
        amended.insert(ignore_permissions=True)
        amended = frappe.get_doc("Timesheet", amended.name)
        amended.append("time_logs", self.entry(self.billable_task, is_billable=None))
        amended.save()
        self.assertEqual([row.is_billable for row in amended.time_logs], [0, 1])

    def test_reversed_time_range_is_refused(self):
        self.assert_refused(
            "To Time cannot be before From Time",
            self.insert,
            self.entry(self.billable_task, hours=9, from_time=f"{self.day} 18:00:00", to_time=f"{self.day} 09:00:00"),
        )
        overnight = self.entry(
            self.billable_task,
            hours=None,
            from_time=f"{self.day} 23:00:00",
            to_time=f"{add_days(self.day, 1)} 01:00:00",
        )
        doc = self.insert(overnight)
        self.assertEqual((doc.time_logs[0].hours, getdate(doc.start_date)), (2, getdate(self.day)))

    def test_replacing_every_saved_entry_is_refused(self):
        doc = frappe.get_doc("Timesheet", self.insert(self.entry(self.billable_task)).name)
        doc.set("time_logs", [self.entry(self.non_billable_task)])
        self.assert_refused("would remove", doc.save)

    def test_unchanged_old_entry_can_still_be_saved(self):
        """Entries saved before these rules, with no task or another billable flag, stay as they are."""
        doc = self.insert(self.entry(self.billable_task), self.entry(self.billable_task))
        doc.time_logs[0].db_set("is_billable", 0)
        doc.time_logs[1].db_set("task", None)
        doc = frappe.get_doc("Timesheet", doc.name)
        doc.time_logs[0].description = "Edited"
        doc.save()
        self.assertEqual(doc.time_logs[0].is_billable, 0)
        self.assertFalse(doc.time_logs[1].task)
        doc = frappe.get_doc("Timesheet", doc.name)
        self.assertEqual(doc.time_logs[1].project, self.project)
        doc.time_logs[0].description = "Edited again"
        doc.save()

    def test_entry_cannot_be_saved_without_its_timesheet(self):
        row = self.insert(self.entry(self.billable_task)).time_logs[0]
        row = frappe.get_doc("Timesheet Detail", row.name)
        row.hours = 5
        self.assert_refused("only be saved with its timesheet", row.save)
