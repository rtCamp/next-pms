import frappe
from frappe import _dict, get_all, whitelist
from frappe.utils.caching import redis_cache

from next_pms.api.generate_pm_report import is_pm_report_configured
from next_pms.permissions.capabilities import get_user_capabilities


@frappe.whitelist(methods=["GET"])
def has_bu_field():
    """Returns true if Business Unit field is present in Employee and Project doctype and Business Unit doctype exists"""
    return (
        frappe.db.exists("DocType", "Business Unit")
        and frappe.get_meta("Employee").has_field("custom_business_unit")
        and frappe.get_meta("Project").has_field("custom_business_unit")
    )


@frappe.whitelist(methods=["GET"])
def has_industry_field():
    """returns true if industry field is present in Project doctype"""
    return frappe.get_meta("Project").has_field("custom_industry")


def has_reporting_manager_field():
    """Whether Employee has the Reporting Manager field (added by the rtcamp app, absent elsewhere)."""
    return frappe.get_meta("Employee").has_field("custom_reporting_manager")


def has_leave_half_field():
    """Whether Leave Application has the First Half/Second Half field (added by the rtcamp app)."""
    return frappe.get_meta("Leave Application").has_field("custom_first_halfsecond_half")


@whitelist(methods=["GET"])
def get_data():
    """returns roles.currencies, has_business_unit, has_industry  data for the current user or passed in user"""
    return {
        "roles": get_current_user_roles(),
        "capabilities": get_user_capabilities(),
        "currencies": get_currencies(),
        "has_business_unit": has_bu_field(),
        "has_industry": has_industry_field(),
        "has_reporting_manager": has_reporting_manager_field(),
        "has_leave_half_field": has_leave_half_field(),
        "can_generate_pm_reports": is_pm_report_configured(),
        "backdate_restricted_before": get_own_backdate_restriction_boundary(),
    }


def get_own_backdate_restriction_boundary():
    """returns the earliest date the current session user may still log their own time
    entry for - any date before this is restricted. See
    doc_events.timesheet.get_backdate_restriction_boundary for the shared calculation."""
    from next_pms.timesheet.api.employee import get_employee_from_user
    from next_pms.timesheet.doc_events.timesheet import (
        get_backdate_restriction_boundary,
    )

    employee = get_employee_from_user()
    if not employee:
        return None
    return get_backdate_restriction_boundary(employee)


@whitelist(methods=["GET"])
def get_current_user_roles():
    """returns the roles for the current user or for the user passed as argument"""
    import frappe

    roles = frappe.get_roles()
    return roles


def get_currencies():
    return get_all("Currency", pluck="name", filters={"enabled": 1})


@whitelist(methods=["GET"])
@redis_cache()
def get_doc_meta(doctype: str):
    """returns the meta for the given doctype with only the fields that the user has permission to access"""
    from frappe import get_meta
    from frappe.model import default_fields
    from frappe.model.meta import get_default_df

    default_fields = list(default_fields)
    default_fields.remove("doctype")
    default_fields.remove("idx")
    default_fields.remove("docstatus")

    doc = get_meta(doctype)
    # Get the permitted fields based on the user's permission
    permitted_fields = doc.get_permitted_fieldnames()
    # create df property map for these fields
    permitted_fields = [field for field in doc.fields if field.fieldname in permitted_fields]

    # add default fields to permitted fields
    for field in default_fields:
        if field not in permitted_fields:
            df = get_default_df(field)
            df.label = field
            permitted_fields.append(df)

    # Create map for default fields
    default_list_fields = [field for field in permitted_fields if field.in_list_view]

    # Check if title field is present in the default fields,if not then add it.
    title_field = doc.get_title_field()
    title_field_exists = any(field.fieldname == title_field for field in default_list_fields)

    if not title_field_exists:
        df = _dict(fieldname=title_field, fieldtype="Data", label=title_field)
        default_list_fields.append(df)

    # Reorder the permitted_fields based on the order in doc.fields
    field_order = {field.fieldname: idx for idx, field in enumerate(doc.fields)}
    permitted_fields.sort(key=lambda field: field_order.get(field.fieldname, float("inf")))
    default_list_fields.sort(key=lambda field: field_order.get(field.fieldname, float("inf")))

    return {
        "fields": permitted_fields,
        "default_fields": default_list_fields,
        "doctype": doctype,
        "title_field": title_field,
    }


@whitelist(methods=["GET"])
def get_liked_documents(doctype: str, fields: list | str | None = None):
    """returns the documents liked by the user for the given doctype and fields if provided"""
    import json

    from frappe import get_all

    if isinstance(fields, str):
        try:
            fields = json.loads(fields)
        except Exception:
            fields = [fields]
    if isinstance(fields, str):
        fields = [fields]

    doc_names = get_all(
        "Comment",
        filters={
            "comment_type": ["in", ["Like", "like"]],
            "owner": frappe.session.user,
            "reference_doctype": doctype,
        },
        page_length=0,
        pluck="reference_name",
    )
    if not doc_names:
        return []

    return frappe.get_list(
        doctype,
        filters={"name": ["in", doc_names]},
        fields=fields or ["name"],
        page_length=0,
    )
