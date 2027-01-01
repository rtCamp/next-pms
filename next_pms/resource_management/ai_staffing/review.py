import json

import frappe


def get_staffing_gaps(projects: list[str]) -> dict[str, list[dict]]:
    """The roles AI staffing left unfilled, by project, while they still need review.

    A deal's roles are listed while some of its AI allocations await approval, or while it has
    no allocation at all, as when the run found nobody. They drop off once someone is allocated
    and every AI allocation is approved or removed. The shared project lists several deals'
    roles, so each one names its deal.
    """
    if not projects:
        return {}
    requests = frappe.get_all(
        "AI Staffing Request",
        filters={"project": ["in", projects], "status": "Allocated", "partly_staffed": 1},
        fields=["name", "project", "uses_shared_project", "unfilled_roles"],
    )
    if not requests:
        return {}

    reviewed_projects = _reviewed("project", [r.project for r in requests if not r.uses_shared_project])
    reviewed_requests = _reviewed("ai_staffing_request", [r.name for r in requests if r.uses_shared_project])

    gaps: dict[str, list[dict]] = {}
    for request in requests:
        roles = json.loads(request.unfilled_roles or "[]")
        if request.uses_shared_project:
            if request.name in reviewed_requests:
                continue
            roles = [{**role, "role": f"{role['role']} ({request.name})"} for role in roles]
        elif request.project in reviewed_projects:
            continue
        gaps.setdefault(request.project, []).extend(roles)
    return gaps


def _reviewed(field: str, values: list[str]) -> set[str]:
    """The `values` of `field` with at least one allocation and none still awaiting approval."""
    if not values:
        return set()
    rows = frappe.get_all(
        "Resource Allocation", filters={field: ["in", values]}, fields=[field, "is_ai_created"], distinct=True
    )
    return {row[field] for row in rows} - {row[field] for row in rows if row.is_ai_created}
