import frappe

# Indexes for the queries Next PMS runs most, added on install and on every migrate (migrate_indexes).
# A list is a composite index, its columns in the order its queries filter on them. A single field also
# needs a search_index row in setup/property_setters.json, or the next schema sync drops its index.
INDEX_TO_ADD = {
    "Timesheet": [
        ["employee", "start_date"],
        ["start_date", "end_date"],
        ["start_date", "custom_weekly_approval_status"],
        "parent_project",
    ],
    # A task's time logs within a time range: the task view's hours per employee.
    "Timesheet Detail": [["task", "from_time"], ["project", "from_time"], "from_time"],
    "Resource Allocation": [["employee", "allocation_end_date"], ["project", "allocation_end_date"]],
    "NextPMS Notifications": [["user", "viewed", "creation"], ["linked_doctype", "linked_document"]],
    "Employee": [["reports_to", "status"], "employee_name", "user_id"],
}


def migrate_indexes() -> None:
    """Add the indexes in INDEX_TO_ADD that a table doesn't have yet. Adding one that is there does
    nothing, so this runs on install and on every migrate."""
    for doctype, fields in INDEX_TO_ADD.items():
        # add_index reads the table's indexes, and would fail on a table that isn't there.
        if not frappe.db.table_exists(doctype):
            continue
        for field in fields:
            frappe.db.add_index(doctype, [field] if isinstance(field, str) else field)
