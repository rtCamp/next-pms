def before_insert(doc, method=None):
    copy_tech_stack_from_deal(doc)


def copy_tech_stack_from_deal(doc):
    import frappe

    deal = doc.get("custom_deal")
    if doc.get("tech_stack") or not deal:
        return

    technologies = frappe.get_all(
        "Tech Stack Item",
        filters={"parenttype": "CRM Deal", "parent": deal, "parentfield": "tech_stack"},
        order_by="idx",
        pluck="technology",
    )
    for technology in technologies:
        doc.append("tech_stack", {"technology": technology})


def validate(doc, method=None):
    validate_tech_stack(doc)
    validate_manager_roles(doc)
    remove_duplicate_delivery_accelerators(doc)


def remove_duplicate_delivery_accelerators(doc):
    rows = doc.get("delivery_accelerators") or []
    seen = set()
    unique = []
    for row in rows:
        if row.delivery_accelerator not in seen:
            seen.add(row.delivery_accelerator)
            unique.append(row)
    if len(unique) == len(rows):
        return
    for idx, row in enumerate(unique, start=1):
        row.idx = idx
    doc.set("delivery_accelerators", unique)


def validate_manager_roles(doc):
    import frappe
    from frappe import _
    from frappe.utils import get_fullname

    from next_pms.permissions.capabilities import ROLE_RESTRICTED_MANAGER_FIELDS, get_missing_manager_role

    for fieldname in ROLE_RESTRICTED_MANAGER_FIELDS:
        user = doc.get(fieldname)
        if not user or not doc.has_value_changed(fieldname):
            continue
        if role := get_missing_manager_role(fieldname, user):
            label = _(doc.meta.get_label(fieldname))
            frappe.throw(
                _("{0} needs at least the {1} role to be the {2}.").format(
                    frappe.bold(get_fullname(user)), frappe.bold(role), label
                ),
                title=_("Missing role for {0}").format(label),
            )


def validate_tech_stack(doc):
    import frappe
    from frappe import _

    if doc.custom_billing_type == "Non-Billable" or doc.get("tech_stack"):
        return
    if doc.is_new() or doc.has_value_changed("custom_billing_type"):
        frappe.throw(_("Tech Stack is required for billable projects."), title=_("Missing Tech Stack"))


def on_update(doc, method=None):
    share_project_with_employee(doc)


def share_project_with_employee(doc):
    import frappe
    import frappe.share
    from frappe import get_value

    if doc.custom_billing_type and doc.custom_billing_type != "Time and Material":
        return
    employee_set = set()
    for team in doc.custom_project_billing_team:
        employee_set.add(team.employee)

    if not employee_set:
        return
    for employee in employee_set:
        user = get_value("Employee", employee, "user_id")
        already_shared = frappe.db.exists(
            "DocShare",
            {"user": user, "share_name": doc.name, "share_doctype": "Project"},
        )
        if not user or already_shared:
            continue
        frappe.share.add_docshare("Project", doc.name, user=user, flags={"ignore_share_permission": True})
