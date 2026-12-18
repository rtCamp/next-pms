from collections.abc import Iterable
from dataclasses import dataclass

import frappe
from frappe.utils.caching import request_cache

from next_pms.permissions.capabilities import (
    ALL,
    CAPABILITIES,
    REPORTS,
    REPORTS_AND_OWN_PROJECTS,
    Scope,
    capability_scope,
    get_project_manager_fields,
)


@dataclass(frozen=True)
class EmployeeScope:
    """Which employees (and, for project-scoped capabilities, which projects) a user reaches
    through one capability. Without the capability the user reaches only themselves."""

    scope: Scope | None
    employee: str | None
    reports: frozenset[str] = frozenset()
    managed_projects: frozenset[str] = frozenset()
    project_members: frozenset[str] = frozenset()

    @property
    def is_unrestricted(self) -> bool:
        return self.scope == ALL

    def allows(self, employee: str | None, project: str | None = None) -> bool:
        if self.is_unrestricted:
            return True
        if employee and employee == self.employee:
            return True
        if self.scope in (REPORTS, REPORTS_AND_OWN_PROJECTS) and employee in self.reports:
            return True
        if self.scope == REPORTS_AND_OWN_PROJECTS:
            if project:
                return project in self.managed_projects
            return employee in self.project_members
        return False

    def employee_ids(self) -> set[str] | None:
        """Employees in scope, or None when the scope is unrestricted."""
        if self.is_unrestricted:
            return None
        return {e for e in (self.employee, *self.reports, *self.project_members) if e}


def get_employee_scope(capability: str, user: str | None = None) -> EmployeeScope:
    return _get_employee_scope(capability, user or frappe.session.user)


@request_cache
def _get_employee_scope(capability: str, user: str) -> EmployeeScope:
    scope = capability_scope(capability, user)
    employee = frappe.db.get_value("Employee", {"user_id": user})
    if scope == ALL or not employee or scope not in (REPORTS, REPORTS_AND_OWN_PROJECTS):
        return EmployeeScope(scope=scope, employee=employee)

    reports = frozenset(frappe.get_all("Employee", filters={"reports_to": employee}, pluck="name"))
    if scope == REPORTS:
        return EmployeeScope(scope=scope, employee=employee, reports=reports)

    managed_projects = get_managed_projects(user)
    return EmployeeScope(
        scope=scope,
        employee=employee,
        reports=reports,
        managed_projects=managed_projects,
        project_members=_get_project_members(managed_projects),
    )


def get_realtime_audience(
    capability: str, employee: str, projects: Iterable[str] = ()
) -> dict[str, frozenset[str] | None]:
    """Users whose `capability` scope may reach `employee`, each mapped to the employee's
    projects that user may see, or None when they see all of them. Covers every user for whom
    `get_employee_scope(capability, user).allows(employee)` holds, or `allows(employee, p)` for
    one of `projects`, plus possibly a few whose scope doesn't reach this employee. Everyone
    returned holds the capability.

    For addressing realtime events to the users who might show the employee, instead of to
    everyone signed in. It mirrors `_get_employee_scope` from the employee's side, so a change
    there needs one here too."""
    grants = CAPABILITIES[capability]
    audience: dict[str, frozenset[str] | None] = dict.fromkeys(
        {"Administrator"} | _enabled_users_with_roles(tuple(r for r, s in grants.items() if s == ALL))
    )
    whole: set[str] = set()
    by_project: dict[str, set[str]] = {}

    user_id, reports_to = frappe.db.get_value("Employee", employee, ["user_id", "reports_to"]) or (None, None)
    if user_id:
        whole.add(user_id)

    if any(s in (REPORTS, REPORTS_AND_OWN_PROJECTS) for s in grants.values()) and reports_to:
        if manager_user := frappe.db.get_value("Employee", reports_to, "user_id"):
            whole.add(manager_user)

    if REPORTS_AND_OWN_PROJECTS in grants.values():
        member_of = set(projects) | set(
            frappe.get_all("Timesheet", filters={"employee": employee}, pluck="parent_project", distinct=True)
        )
        if user_id:
            member_of.update(
                frappe.get_all(
                    "DocShare",
                    filters={"user": user_id, "share_doctype": "Project", "everyone": 0},
                    pluck="share_name",
                )
            )
        member_of.discard(None)
        fields = get_project_manager_fields()
        if member_of and fields:
            rows = frappe.get_all("Project", filters={"name": ["in", list(member_of)]}, fields=["name", *fields])
            for row in rows:
                for field in fields:
                    if row[field]:
                        by_project.setdefault(row[field], set()).add(row.name)

    for user in whole - audience.keys():
        if capability_scope(capability, user):
            audience[user] = None
    for user, managed in by_project.items():
        if user not in audience and capability_scope(capability, user) == REPORTS_AND_OWN_PROJECTS:
            audience[user] = frozenset(managed)
    return audience


@request_cache
def _enabled_users_with_roles(roles: tuple[str, ...]) -> set[str]:
    if not roles:
        return set()
    holders = frappe.get_all(
        "Has Role", filters={"role": ["in", roles], "parenttype": "User"}, pluck="parent", distinct=True
    )
    if not holders:
        return set()
    return set(frappe.get_all("User", filters={"name": ["in", holders], "enabled": 1}, pluck="name"))


def get_managed_projects(user: str) -> frozenset[str]:
    """Projects that name `user` in any manager field: project, engineering or account manager."""
    or_filters = dict.fromkeys(get_project_manager_fields(), user)
    if not or_filters:
        return frozenset()
    return frozenset(frappe.get_all("Project", or_filters=or_filters, pluck="name"))


def _get_project_members(projects: frozenset[str]) -> frozenset[str]:
    """Employees shared on any of `projects` or with time logged against one of them."""
    if not projects:
        return frozenset()
    shared_users = frappe.get_all(
        "DocShare",
        filters={"share_doctype": "Project", "share_name": ["in", list(projects)], "everyone": 0},
        pluck="user",
    )
    shared = frappe.get_all("Employee", filters={"user_id": ["in", shared_users]}, pluck="name") if shared_users else []
    logged = frappe.get_all(
        "Timesheet", filters={"parent_project": ["in", list(projects)]}, pluck="employee", distinct=True
    )
    return frozenset(shared) | frozenset(logged)
