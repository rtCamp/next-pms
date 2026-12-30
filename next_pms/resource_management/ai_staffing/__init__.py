import frappe

CRM_XT_APP = "frappe_crm_xt"


def crm_xt_installed() -> bool:
    """Staffing reads the deal fields frappe_crm_xt adds, so it only runs where that app is installed."""
    return CRM_XT_APP in frappe.get_installed_apps()


def get_shared_project() -> str | None:
    """The project that holds every deal's allocations, when AI staffing is set to use one."""
    settings = frappe.get_cached_doc("AI Staffing Settings")
    return settings.shared_project if settings.use_shared_project else None
