from collections import defaultdict

import frappe
from frappe.share import add_docshare

from next_pms.permissions.capabilities import get_project_manager_fields


def execute():
    """Share every project, whatever its billing type, with its enabled managers and billing team
    (read access), unless it's shared with them already."""
    manager_fields = get_project_manager_fields()
    members = defaultdict(set)

    for project in frappe.get_all("Project", fields=["name", *manager_fields]):
        members[project.name].update(project.get(field) for field in manager_fields)

    employee_users = dict(
        frappe.get_all("Employee", filters={"user_id": ["is", "set"]}, fields=["name", "user_id"], as_list=True)
    )
    for row in frappe.get_all("Project Billing Team", filters={"parenttype": "Project"}, fields=["parent", "employee"]):
        members[row.parent].add(employee_users.get(row.employee))

    users = {user for project_users in members.values() for user in project_users if user}
    enabled_users = (
        set(frappe.get_all("User", filters={"name": ["in", list(users)], "enabled": 1}, pluck="name"))
        if users
        else set()
    )
    enabled_users -= {"Administrator", "Guest"}
    shared = {
        (share.share_name, share.user)
        for share in frappe.get_all(
            "DocShare", filters={"share_doctype": "Project", "everyone": 0}, fields=["share_name", "user"]
        )
    }

    for project, project_users in members.items():
        for user in sorted(project_users & enabled_users):
            # add_docshare would reset an existing share to read-only
            if (project, user) in shared:
                continue
            add_docshare("Project", project, user=user, flags={"ignore_share_permission": True})
