import json

import frappe


def get_staffing_gaps(projects: list[str]) -> dict[str, list[dict]]:
    """The roles AI staffing left unfilled, by project, while they still need review.

    A project is listed while some of its AI allocations await approval, or while it has no
    allocation at all, as when the run found nobody. It drops off once someone is allocated
    and every AI allocation is approved or removed.
    """
    if not projects:
        return {}
    requests = frappe.get_all(
        "AI Staffing Request",
        filters={"project": ["in", projects], "status": "Allocated", "partly_staffed": 1},
        fields=["project", "unfilled_roles"],
    )
    if not requests:
        return {}

    staffed = list({r.project for r in requests})
    allocated = set(
        frappe.get_all("Resource Allocation", filters={"project": ["in", staffed]}, pluck="project", distinct=True)
    )
    awaiting_review = set(
        frappe.get_all(
            "Resource Allocation",
            filters={"project": ["in", staffed], "is_ai_created": 1},
            pluck="project",
            distinct=True,
        )
    )

    gaps: dict[str, list[dict]] = {}
    for request in requests:
        if request.project in allocated and request.project not in awaiting_review:
            continue
        gaps.setdefault(request.project, []).extend(json.loads(request.unfilled_roles or "[]"))
    return gaps
