from unittest.mock import patch

import frappe
from erpnext import get_default_company
from frappe.tests import IntegrationTestCase

from next_pms.resource_management.doctype.ai_staffing_settings import ai_staffing_settings


class TestAIStaffingSettings(IntegrationTestCase):
    def test_cannot_be_enabled_without_frappe_crm_xt(self):
        settings = frappe.get_single("AI Staffing Settings")
        settings.enabled = 1

        with patch.object(ai_staffing_settings, "crm_xt_installed", return_value=False):
            self.assertRaisesRegex(frappe.ValidationError, "frappe_crm_xt", settings.save)

    def test_can_be_disabled_without_frappe_crm_xt(self):
        settings = frappe.get_single("AI Staffing Settings")
        settings.enabled = 0

        with patch.object(ai_staffing_settings, "crm_xt_installed", return_value=False):
            settings.save()

    def test_minimum_probability_is_a_percentage(self):
        for value in (-1, 101):
            with self.subTest(value=value):
                settings = frappe.get_single("AI Staffing Settings")
                settings.enabled = 0
                settings.min_probability = value
                self.assertRaisesRegex(frappe.ValidationError, "between 0 and 100", settings.save)

    def test_the_shared_project_must_be_chosen_and_have_a_customer(self):
        project = frappe.get_doc(
            {"doctype": "Project", "project_name": "AIS No Customer", "company": get_default_company()}
        ).insert(ignore_permissions=True)
        for shared_project, message in ((None, "Choose the shared project"), (project.name, "has no customer")):
            with self.subTest(shared_project=shared_project):
                settings = frappe.get_single("AI Staffing Settings")
                settings.update({"enabled": 0, "use_shared_project": 1, "shared_project": shared_project})
                self.assertRaisesRegex(frappe.ValidationError, message, settings.save)
