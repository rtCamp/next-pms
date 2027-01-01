import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import flt

from next_pms.resource_management.ai_staffing import crm_xt_installed


class AIStaffingSettings(Document):
    def validate(self):
        if not 0 <= flt(self.min_probability) <= 100:
            frappe.throw(_("Minimum Deal Probability must be between 0 and 100."))
        if self.use_shared_project:
            self.validate_shared_project()
        if not self.enabled:
            return
        if not crm_xt_installed():
            frappe.throw(_("Install the Frappe CRM XT app (frappe_crm_xt) before enabling AI staffing."))
        if not self.qualifying_stages:
            frappe.throw(_("Add at least one qualifying Sales Stage before enabling AI staffing."))

    def validate_shared_project(self):
        if not self.shared_project:
            frappe.throw(_("Choose the shared project that will hold every deal's allocations."))
        if not frappe.db.get_value("Project", self.shared_project, "customer"):
            frappe.throw(
                _("Project {0} has no customer, which every allocation needs. Set one on it first.").format(
                    self.shared_project
                )
            )
