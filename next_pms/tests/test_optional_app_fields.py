"""Code paths that must work when optional apps aren't installed.

Business Unit, Reporting Manager, Industry and Account Manager are added by other apps, so a
frappe + erpnext + hrms + next_pms site doesn't have them. These tests hide such fields from the
meta, so they behave the same on any site.
"""

import json
from unittest.mock import patch

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, today

from next_pms.api.generate_pm_report import get_api_key, is_pm_report_configured
from next_pms.next_pms.report.profit_report import profit_report
from next_pms.next_projects.api.project import get_projects_view
from next_pms.next_projects.api.utils import drop_missing_project_field_filters
from next_pms.resource_management.api.utils.helpers import normalize_team_view_filters
from next_pms.resource_management.report.capacity_planning import capacity_planning
from next_pms.resource_management.report.over_capacity import over_capacity
from next_pms.resource_management.report.spare_capacity_report import spare_capacity_report
from next_pms.timesheet.api.app import get_data

ABSENT_FIELD = "custom_qa_absent_field"


class MetaWithout:
    """A DocType's meta with some fields hidden, as on a site without the app that adds them."""

    def __init__(self, meta, *hidden):
        self._meta = meta
        self._hidden = set(hidden)

    def has_field(self, fieldname):
        return fieldname not in self._hidden and self._meta.has_field(fieldname)

    def __getattr__(self, name):
        return getattr(self._meta, name)


def hide_fields(target, doctype, *fieldnames):
    """Patch the `get_meta` at `target` so `doctype`'s meta hides `fieldnames`."""
    real_get_meta = frappe.get_meta

    def get_meta(dt, *args, **kwargs):
        meta = real_get_meta(dt, *args, **kwargs)
        return MetaWithout(meta, *fieldnames) if dt == doctype else meta

    return patch(target, side_effect=get_meta)


def employee_meta_without(*fieldnames):
    return MetaWithout(frappe.get_meta("Employee"), *fieldnames)


def fieldnames(columns):
    return [col["fieldname"] for col in columns]


class TestTeamViewFiltersWithoutOptionalFields(IntegrationTestCase):
    def test_drops_conditions_on_missing_employee_fields(self):
        filters = [
            ["reporting_manager", "=", "Someone"],
            ["business_unit", "=", "Some Unit"],
            ["designation", "=", "Engineer"],
        ]
        with hide_fields("frappe.get_meta", "Employee", "custom_reporting_manager", "custom_business_unit"):
            employee_conditions, *_ = normalize_team_view_filters(filters, allow_privileged=True)

        self.assertEqual(employee_conditions, [["designation", "=", "Engineer"]])


class TestProjectsViewWithoutOptionalFields(IntegrationTestCase):
    def test_drops_conditions_on_missing_project_fields(self):
        filters = [
            [ABSENT_FIELD, "=", "x"],
            ["status", "=", "Open"],
            ["name", "=", "PROJ-0001"],
            ["tag", "=", "python"],
            ["Project User", "user", "=", "someone@example.com"],
        ]

        self.assertEqual(drop_missing_project_field_filters(filters), filters[1:])

    def test_list_ignores_filter_on_missing_field(self):
        result = get_projects_view(view="list", filters=json.dumps([[ABSENT_FIELD, "=", "x"]]), limit=1)

        self.assertIn("data", result)


class TestReportColumnsWithoutOptionalFields(IntegrationTestCase):
    def test_over_capacity_keeps_employee_columns(self):
        meta = employee_meta_without("custom_business_unit", "custom_reporting_manager")

        self.assertEqual(
            fieldnames(over_capacity.get_columns(meta)),
            ["employee", "employee_name", "status", "reports_to", "capacity_hours", "logged_hours"],
        )

    def test_capacity_planning_keeps_designation(self):
        columns = fieldnames(capacity_planning.get_columns(employee_meta_without("custom_business_unit")))

        self.assertIn("designation", columns)
        self.assertNotIn("custom_business_unit", columns)

    def test_profit_report_keeps_designation(self):
        with hide_fields(
            "next_pms.next_pms.report.profit_report.profit_report.get_meta", "Employee", "custom_business_unit"
        ):
            columns = fieldnames(profit_report.get_columns())

        self.assertIn("designation", columns)
        self.assertNotIn("custom_business_unit", columns)


class TestSpareCapacityWithoutBusinessUnit(IntegrationTestCase):
    def test_default_grouping_aggregates_without_business_unit(self):
        filters = frappe._dict({"from": today(), "to": add_days(today(), 6), "aggregate": 1})

        with patch("erpnext.setup.utils.get_exchange_rate", return_value=1):
            data = spare_capacity_report.get_data(filters, has_bu_field=False)

        self.assertIsInstance(data, list)


class TestPmReportApiKeyMissing(IntegrationTestCase):
    def test_missing_key_returns_none(self):
        frappe.db.delete(
            "__Auth",
            {"doctype": "Timesheet Settings", "name": "Timesheet Settings", "fieldname": "pm_report_api_key"},
        )

        self.assertIsNone(get_api_key())


class TestFrontendFlagsForOptionalApps(IntegrationTestCase):
    def test_get_data_reports_missing_fields(self):
        with (
            hide_fields("frappe.get_meta", "Employee", "custom_reporting_manager"),
            patch("next_pms.timesheet.api.app.has_leave_half_field", return_value=False),
        ):
            data = get_data()

        self.assertFalse(data["has_reporting_manager"])
        self.assertFalse(data["has_leave_half_field"])

    def test_optional_project_fields_lists_filter_fields(self):
        fields = frappe.get_module("next_pms.www.next-pms.index").optional_project_fields()

        for fieldname in ("custom_business_unit", "custom_industry", "custom_account_manager_"):
            self.assertIn(fieldname, fields)

    def test_has_meetings_needs_rtminutes(self):
        has_meetings = frappe.get_module("next_pms.www.next-pms.index").has_meetings

        with patch("frappe.get_installed_apps", return_value=["frappe", "next_pms"]):
            self.assertFalse(has_meetings())
        with patch("frappe.get_installed_apps", return_value=["frappe", "next_pms", "rtminutes"]):
            self.assertTrue(has_meetings())

    def test_pm_reports_need_llm_urls(self):
        with patch.dict(frappe.conf, {"llm_summarize_url": "", "llm_status_url": ""}):
            self.assertFalse(is_pm_report_configured())
