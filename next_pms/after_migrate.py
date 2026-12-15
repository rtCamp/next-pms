import frappe

# Indexes for the queries Next PMS runs most, added on every migrate (migrate_indexes). A list is a
# composite index, its columns in the order its queries filter on them.
INDEX_TO_ADD = {
    # A task's time logs within a time range: the task view's hours per employee.
    "Timesheet Detail": [["task", "from_time"]],
    # Allocations overlapping a date window, by employee (team view, dashboard, the overlap check
    # on save) or by project (project view, remaining hours). allocation_end_date follows because
    # `end >= window start` is the filter that skips the past, where most allocations are.
    "Resource Allocation": [["employee", "allocation_end_date"], ["project", "allocation_end_date"]],
    # A user's unread notifications, newest first (the tray on every page, mark as viewed), and
    # the notifications of one document (leave resolve, the AI allocation sync's locking read).
    "NextPMS Notifications": [["user", "viewed", "creation"], ["linked_doctype", "linked_document"]],
    # A manager's reportees: the employee scope of every request and the manager dashboard.
    "Employee": [["reports_to", "status"]],
}


def migrate_indexes() -> None:
    """Add the indexes in INDEX_TO_ADD that a table doesn't have yet. Adding one that is there does
    nothing, so this runs on every migrate."""
    for doctype, fields in INDEX_TO_ADD.items():
        # add_index reads the table's indexes, and would fail on a table that isn't there.
        if not frappe.db.table_exists(doctype):
            continue
        for field in fields:
            frappe.db.add_index(doctype, [field] if isinstance(field, str) else field)
