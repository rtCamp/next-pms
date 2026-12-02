import frappe

# Indexes for the queries Next PMS runs most, added on every migrate (migrate_indexes). A list is a
# composite index, its columns in the order its queries filter on them.
#
# Some of these were first added by patches (timesheet/patches/add_*index*.py). A patch runs once,
# and schema sync drops a single-column index whose field isn't a Search Index, so those indexes
# could go missing for good. Adding them here brings them back on the next migrate.
INDEX_TO_ADD = {
    "Timesheet Detail": [
        # A task's time logs, often within a time range: the task view's hours per employee, the
        # task's time and cost totals, and its status from its logs.
        ["task", "from_time"],
        # Time logs in a time range, for every project or for one.
        "from_time",
        ["project", "from_time"],
    ],
    "Timesheet": [
        # Team timesheets: a week's timesheets, by approval status or by employee.
        ["start_date", "custom_weekly_approval_status"],
        ["employee", "start_date"],
        ["start_date", "end_date"],
        # A project's timesheets.
        "parent_project",
    ],
    # Employees by name in the team views, and an employee by their user.
    "Employee": ["employee_name", "user_id"],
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
