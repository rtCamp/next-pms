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
    share_project_with_members(doc)


def share_project_with_members(doc):
    """Share the project with the people newly set on it: its managers and its billing team.

    Runs for every billing type. Nobody loses access here: a replaced manager keeps their
    share, since they may still be involved in the account.
    """
    users = get_project_member_users(doc)
    if previous := doc.get_doc_before_save():
        users -= get_project_member_users(previous)
    share_project_with_users(doc.name, users)


def get_project_member_users(doc) -> set[str]:
    """Users set as the project's managers or on its billing team."""
    import frappe

    from next_pms.permissions.capabilities import get_project_manager_fields

    users = {doc.get(fieldname) for fieldname in get_project_manager_fields()}
    if employees := {row.employee for row in doc.get("custom_project_billing_team") or [] if row.employee}:
        users.update(frappe.get_all("Employee", filters={"name": ["in", list(employees)]}, pluck="user_id"))
    return {user for user in users if user}


def share_project_with_users(project: str, users: set[str]) -> None:
    """Give each enabled user read access to the project, skipping those it's already shared with."""
    import frappe
    import frappe.share

    users = users - {"Administrator", "Guest"}
    if not users:
        return
    users = set(frappe.get_all("User", filters={"name": ["in", list(users)], "enabled": 1}, pluck="name"))
    # add_docshare resets an existing share to read-only, so users who already have one are skipped
    shared = frappe.get_all(
        "DocShare",
        filters={"share_doctype": "Project", "share_name": project, "user": ["in", list(users)]},
        pluck="user",
    )
    for user in sorted(users - set(shared)):
        frappe.share.add_docshare("Project", project, user=user, flags={"ignore_share_permission": True})
