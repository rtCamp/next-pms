from collections import defaultdict

import frappe
from frappe import _, get_value, throw
from frappe.utils import (
    add_days,
    add_to_date,
    cint,
    date_diff,
    flt,
    formatdate,
    get_datetime,
    get_link_to_form,
    getdate,
    time_diff_in_hours,
    today,
)


#  Doc Events for Timesheet DocType
def validate(doc, method=None):
    set_date(doc)
    validate_rejected_rows_unchanged(doc)
    validate_time(doc)
    validate_dates(doc)
    update_note(doc)
    flush_cache(doc)


def before_insert(doc, method=None):
    apply_entry_rules(doc)
    set_date(doc)
    validate_existing_timesheet(doc)
    validate_approved_timesheet(doc)


def before_save(doc, method=None):
    from frappe.utils import get_datetime

    if not doc.get("time_logs"):
        return
    #  Update the from_time and to_time to have only date part and time part as 00:00:00
    for key, data in enumerate(doc.get("time_logs")):
        from_time = get_datetime(data.from_time).replace(hour=0, minute=0, second=0, microsecond=0)
        to_time = get_datetime(data.to_time).replace(hour=0, minute=0, second=0, microsecond=0)
        doc.time_logs[key].from_time = from_time
        doc.time_logs[key].to_time = to_time
        # An old entry without a task keeps its project.
        if data.task:
            doc.time_logs[key].project = get_value("Task", data.task, "project")
    validate_start_date(doc)


def on_update(doc, method=None):
    from next_pms.timesheet.api.utils import update_weekly_status_of_timesheet

    doc.update_task_and_project()
    update_weekly_status_of_timesheet(doc.employee, getdate(doc.start_date))
    # The attribute ignore_backdated_validation is only available when re-caclulating
    # the timesheets, hence publish events when it is false
    if not doc.ignore_backdated_validation:
        publish_timesheet_update(doc.employee, doc.start_date, _touched_projects(doc))


def after_delete(doc, method=None):
    doc.update_task_and_project()
    flush_cache(doc)
    # The attribute ignore_backdated_validation is only available when re-caclulating
    # the timesheets, hence publish events when it is false
    if not doc.ignore_backdated_validation:
        publish_timesheet_update(doc.employee, doc.start_date, _touched_projects(doc))


def before_validate(doc, method=None):
    apply_entry_rules(doc)
    set_parent_project(doc)
    move_rejected_hours(doc)


def before_submit(doc, method=None):
    validate_self_approval(doc)
    doc.custom_approval_status = "Approved"


def on_trash(doc, method=None):
    validate_no_rejected_rows(doc)


def on_cancel(doc, method=None):
    flush_cache(doc)
    # The attribute ignore_backdated_validation is only available when re-caclulating
    # the timesheets, hence publish events when it is false
    if not doc.ignore_backdated_validation:
        publish_timesheet_update(doc.employee, doc.start_date, _touched_projects(doc))


def refuse_direct_row(doc, method=None):
    """Timesheet Detail: a row saved on its own skips every Timesheet rule and total. Rows saved
    with their timesheet don't run this."""
    throw(_("A time entry can only be saved with its timesheet.") + " " + _how_to_log_time())


#  Custom Methods for Timesheet DocType events
def apply_entry_rules(doc):
    """Make every new or changed time entry what the timesheet page would save, whoever writes it:
    the page, the desk, a script, an import or an AI assistant. What the task decides is filled in,
    and what can't be decided is refused with the way to do it. Entries that didn't change are left
    alone, so old timesheets can still be saved, approved and recalculated."""
    if doc.docstatus == 2:
        return
    if not doc.time_logs:
        throw(_("A timesheet needs at least one time entry in {0}.").format("time_logs") + " " + _how_to_log_time())
    previous = None if doc.is_new() else doc.get_doc_before_save()
    saved = {row.name: row for row in previous.time_logs} if previous else {}

    protect_approval_status(doc, previous)
    if saved and saved.keys().isdisjoint(row.name for row in doc.time_logs):
        throw(
            _("This would remove the {0} time entries already in {1}.").format(len(saved), doc.name)
            + " "
            + _how_to_log_time()
        )
    changed = [row for row in doc.time_logs if is_changed(row, saved.get(row.name))]
    for row in changed:
        # Only the rows an amendment is created with are copies that keep their billable choice.
        fill_from_task(row, is_new=row.name not in saved, amended=bool(doc.amended_from) and not previous)
    if changed or (previous and doc.parent_project != previous.parent_project):
        days = {getdate(row.from_time) for row in doc.time_logs}
        projects = {row.project for row in doc.time_logs}
        if previous:
            days.add(getdate(previous.start_date))
            projects.add(doc.parent_project)
        if len(days) > 1:
            throw(_("A timesheet holds one day.") + " " + _how_to_log_time())
        if len(projects) > 1:
            throw(_("A timesheet holds one project.") + " " + _how_to_log_time())
    if not previous:
        # Before validate_existing_timesheet, which looks for the same day and project.
        doc.parent_project = doc.time_logs[0].project
    elif (doc.employee, doc.parent_project) != (previous.employee, previous.parent_project):
        # The day comes from the entries, whatever dates the caller sent.
        set_date(doc)
        validate_existing_timesheet(doc)


def is_changed(row, saved_row):
    return (
        not saved_row
        or row.task != saved_row.task
        or row.project != saved_row.project
        or getdate(row.from_time) != getdate(saved_row.from_time)
    )


def fill_from_task(row, is_new, amended):
    task = row.task and get_value("Task", row.task, ["project", "custom_is_billable"], as_dict=True)
    if not task:
        throw(
            _("Row {0}: a time entry needs a task. Ask which one; do not guess.").format(row.idx)
            + " "
            + _how_to_log_time()
        )
    if row.from_time and row.to_time and get_datetime(row.to_time) < get_datetime(row.from_time):
        throw(_("Row {0}: To Time cannot be before From Time.").format(row.idx))
    row.project = task.project
    # As on the page: a saved entry keeps its billable choice when its task changes.
    if is_new and not (amended or row.flags.keep_billable):
        row.is_billable = task.custom_is_billable
    if not row.from_time and row.to_time:
        row.from_time = add_to_date(row.to_time, hours=-flt(row.hours))
    if not row.from_time:
        throw(_("Row {0}: From Time is needed, for the day of the entry.").format(row.idx))
    if not flt(row.hours) and not flt(row.rejected_hours) and row.to_time:
        row.hours = time_diff_in_hours(row.to_time, row.from_time)
    # Only the day is kept, so an entry that runs past midnight stays on the day it started.
    row.to_time = row.from_time


def protect_approval_status(doc, previous):
    """The status comes from the approval flow. A new timesheet has none yet, and only a System
    Manager may set it on their own timesheet, as in validate_self_approval."""
    if not previous:
        if doc.docstatus == 0:
            doc.custom_approval_status = "Not Submitted"
        return
    from next_pms.timesheet.api.employee import get_employee_from_user

    if doc.employee == get_employee_from_user() and "System Manager" not in frappe.get_roles():
        doc.custom_approval_status = previous.custom_approval_status


def _how_to_log_time() -> str:
    # Short, as AI clients cut long errors: Frappe Flow keeps 300 characters.
    return _(
        "To log time from code or AI, call next_pms.timesheet.api.timesheet.bulk_save with timesheet_entries: "
        "a list of date, task, hours, description, employee. It picks the right timesheet."
    )


def set_date(doc):
    if doc.docstatus == 2 and not doc.time_logs:
        return
    start_date = min(getdate(d.from_time) for d in doc.time_logs)
    end_date = max(getdate(d.to_time) for d in doc.time_logs)

    if start_date and end_date:
        doc.start_date = getdate(start_date)
        doc.end_date = getdate(end_date)


def update_note(doc):
    note = ""
    for data in doc.get("time_logs"):
        if data.description:
            note += data.description.replace("\n", "<br>")
        note += "<br>"
    doc.note = note


def validate_time(doc):
    if not doc.employee:
        throw(_("Employee is required."))
    for data in doc.get("time_logs"):
        if not flt(data.hours) and not flt(data.rejected_hours):
            throw(_("Hour should be greater than 0."))

    if doc.total_hours > 24:
        throw(_("You cannot log more than 24 hours in a single day."))


def move_rejected_hours(doc):
    """Park the hours of a newly rejected timesheet in rejected_hours and zero hours, so the
    rejected work stays on record without counting toward any total. Stamping the rejection date
    opens the rejected-timesheet correction window (see get_date_access); validate_dates reads it
    back from the database, so this save cannot unlock its own date. The window trusts the stored
    date, so a value sent with the save is always replaced: read_only is enforced only in the UI."""
    previous = doc.get_doc_before_save()
    doc.custom_rejected_on = previous.custom_rejected_on if previous else None
    if doc.custom_approval_status != "Rejected":
        return
    if previous and previous.custom_approval_status == "Rejected":
        return
    doc.custom_rejected_on = today()
    for row in doc.time_logs:
        if flt(row.hours):
            row.rejected_hours = row.hours
            row.hours = 0


def validate_rejected_rows_unchanged(doc):
    """Refuse changes to rows holding rejected hours, so a rejection stays on record and the
    corrected work is logged as a new entry. System Managers are exempt so a wrong rejection can
    still be corrected from the desk."""
    previous = doc.get_doc_before_save()
    if not previous or _can_override_rejection_lock():
        return
    current = {row.name: row for row in doc.time_logs}
    for old in previous.time_logs:
        if not flt(old.rejected_hours):
            continue
        new = current.get(old.name)
        if (
            not new
            or getdate(new.from_time) != getdate(old.from_time)
            or any(
                new.get(field) != old.get(field)
                for field in (
                    "task",
                    "description",
                    "is_billable",
                    "hours",
                    "rejected_hours",
                    "custom_rejection_reason",
                )
            )
        ):
            throw(_("Rejected time entries cannot be changed or removed."))


def validate_no_rejected_rows(doc):
    """Refuse deleting a timesheet that holds rejected hours, since removing the whole document
    would drop the rejection record the row lock protects. System Managers are exempt so the
    document can still be removed from the desk."""
    if _can_override_rejection_lock():
        return
    if any(flt(row.rejected_hours) for row in doc.time_logs):
        throw(_("Rejected time entries cannot be changed or removed."))


def _can_override_rejection_lock() -> bool:
    return frappe.session.user == "Administrator" or "System Manager" in frappe.get_roles()


def validate_is_time_billable(doc, method=None):
    for key, data in enumerate(doc.get("time_logs")):
        value = get_value("Task", data.task, "custom_is_billable")
        doc.time_logs[key].is_billable = value


def validate_dates(doc):
    """Validate if time entry is made for holidays or leave days."""
    if _is_exempt_from_backdate_validation() or doc.ignore_backdated_validation:
        return
    #  Do not allow the time entry for more then one day.
    if date_diff(doc.end_date, doc.start_date) > 0:
        throw(_("Timesheet should not exceed more than one day."))

    message = get_date_restriction_message(doc.employee, [doc.start_date])
    if message:
        throw(message)


def get_date_restriction_message(employee: str, dates: list) -> str | None:
    """The reason the current session user may not write a timesheet for `employee` on `dates`,
    or None when every date is writable. Same rule validate_dates enforces per document, asked
    once for a whole set of dates - so a caller that hands the write off to a background job can
    refuse up front instead of parking the week mid-flight when the job dies on the same check."""
    if _is_exempt_from_backdate_validation():
        return None

    dates = [getdate(date) for date in dates]
    if not dates:
        return None

    today_date = getdate(today())

    #  Check if the future time entry is allowed.
    if max(dates) > today_date and not frappe.db.get_single_value("Timesheet Settings", "allow_future_entries"):
        return _("Future time entries are not allowed.")

    #  Check if the backdated time entry falls within the allowed working-day window.
    if min(dates) < today_date:
        boundary, unlocked_dates = get_date_access([employee], min(dates), max(dates))[employee]
        if boundary and any(date < getdate(boundary) and str(date) not in unlocked_dates for date in dates):
            return _("Backdated time entries are not allowed. The earliest date you can log time for is {0}.").format(
                formatdate(boundary)
            )

    return None


def _is_exempt_from_backdate_validation() -> bool:
    """True if the current session user is fully exempt from backdate validation -
    Administrator, or holding a role listed in Timesheet Settings' Ignored Role table.
    Shared by validate_dates and get_backdate_restriction_boundary so there's exactly one
    place this exemption is decided."""
    from frappe import get_roles

    if frappe.session.user == "Administrator":
        return True

    ignore_roles = frappe.get_all("Timesheet Role", pluck="role")
    return bool(set(get_roles()).intersection(ignore_roles))


def get_backdate_restriction_boundary(employee: str) -> str | None:
    """Returns the earliest date (inclusive) `employee` may still log a time entry for, from
    the current session user's perspective. Any date before the returned boundary is
    restricted. Returns None if the current session user is exempt entirely (see
    _is_exempt_from_backdate_validation) - meaning no date should be treated as restricted.
    Thin single-employee wrapper over get_date_access - callers rendering many employees at
    once should call that directly instead of looping this."""
    return get_backdate_restriction_boundaries([employee]).get(employee)


def get_backdate_restriction_boundaries(employees: list) -> dict:
    """Batch form of get_backdate_restriction_boundary."""
    return {employee: boundary for employee, (boundary, _unlocked) in get_date_access(employees).items()}


def get_date_access(employees: list, start_date=None, end_date=None) -> dict:
    """Single source of truth for which dates the current session user may write for each of
    `employees`: {employee: (boundary, unlocked_dates)}. Used by validate_dates, the approval
    pre-check, and for the boundary the team and project pages disable cells by. The pages take
    their unlocked days from get_rejection_unlocked_dates instead, since those are broadcast.

    `boundary` is the earliest date still inside the backdated-entry limit (None when exempt).
    `unlocked_dates` are the days between start_date and end_date that sit before the boundary
    but stay writable because a timesheet on that day was rejected within the last
    allow_rejected_timesheet_edit_till working days - a reviewer who rejects late must not
    leave the employee unable to correct the day, nor themselves unable to review the fix.

    One round of holiday/leave queries and at most one Timesheet query, regardless of how many
    employees are passed; the Timesheet query only runs when some requested day is past the
    boundary, so a write inside the limit pays nothing extra."""
    if not employees:
        return {}

    if _is_exempt_from_backdate_validation():
        return {employee: (None, []) for employee in employees}

    today_date = getdate(today())

    if frappe.db.get_single_value("Timesheet Settings", "allow_backdated_entries"):
        allowed_days_by_employee = _get_effective_backdated_allowed_days(employees)
    else:
        allowed_days_by_employee = dict.fromkeys(employees, 0)

    non_working_days = _get_non_working_days(
        [employee for employee in employees if allowed_days_by_employee[employee] > 0], today_date
    )
    boundaries = {
        employee: _walk_back_working_days(
            today_date, allowed_days_by_employee[employee], non_working_days.get(employee, set())
        )
        for employee in employees
    }

    unlocked_dates = {}
    if start_date and end_date:
        start_date = getdate(start_date)
        restricted = {employee: boundary for employee, boundary in boundaries.items() if start_date < boundary}
        if restricted:
            open_days = get_rejection_unlocked_dates(
                list(restricted), start_date, min(getdate(end_date), max(restricted.values())), non_working_days
            )
            unlocked_dates = {
                employee: [day for day in days if getdate(day) < restricted[employee]]
                for employee, days in open_days.items()
            }

    return {employee: (str(boundaries[employee]), unlocked_dates.get(employee, [])) for employee in employees}


def get_rejection_unlocked_dates(employees: list, start_date, end_date, non_working_days: dict | None = None) -> dict:
    """{employee: sorted days between start_date and end_date holding a timesheet rejected within
    the last allow_rejected_timesheet_edit_till working days}. It ignores the backdate boundary and
    exemptions, so the answer is the same for every viewer: a payload built while the reviewer
    saves is broadcast to the employee's page too. get_date_access applies the boundary. Approved
    documents still count, so approving one project of a rejected day does not lock the rest of it
    mid-review."""
    window_days = cint(frappe.db.get_single_value("Timesheet Settings", "allow_rejected_timesheet_edit_till"))
    if not employees or window_days <= 0:
        return {}

    rows = frappe.get_all(
        "Timesheet",
        filters={
            "employee": ["in", employees],
            "start_date": ["between", [getdate(start_date), getdate(end_date)]],
            "docstatus": ["<", 2],
            "custom_rejected_on": ["is", "set"],
        },
        fields=["employee", "start_date", "custom_rejected_on"],
    )
    if not rows:
        return {}

    rejected_on_by_employee = defaultdict(dict)
    for row in rows:
        day = str(getdate(row.start_date))
        rejected_on = getdate(row.custom_rejected_on)
        days = rejected_on_by_employee[row.employee]
        days[day] = max(rejected_on, days.get(day, rejected_on))

    today_date = getdate(today())
    non_working_days = dict(non_working_days or {})
    missing = [employee for employee in rejected_on_by_employee if employee not in non_working_days]
    non_working_days.update(_get_non_working_days(missing, today_date))

    unlocked_dates = {}
    for employee, rejected_on_by_day in rejected_on_by_employee.items():
        window_start = _rejection_window_start(today_date, window_days, non_working_days.get(employee, set()))
        unlocked_dates[employee] = sorted(
            day for day, rejected_on in rejected_on_by_day.items() if rejected_on >= window_start
        )
    return unlocked_dates


def _rejection_window_start(today_date, window_days: int, non_working_days: set):
    """The earliest rejection date whose window is still open: at most `window_days` working days
    lie after it, up to and including today. The rejection day itself never counts, so rejecting
    on a holiday or weekly-off buys no extra day, and a non-working today uses none up."""
    search_start = add_days(today_date, -WORKING_DAY_SEARCH_DAYS)
    working_days_counted = 0
    current_date = today_date
    while current_date > search_start:
        if str(current_date) not in non_working_days:
            if working_days_counted == window_days:
                break
            working_days_counted += 1
        current_date = add_days(current_date, -1)
    return current_date


def _get_effective_backdated_allowed_days(employees: list) -> dict:
    """Resolves the 'allow backdated entries till' day threshold for every employee in
    `employees`, from the current session user's perspective: the manager threshold applies
    if they review others' timesheets (or hold an HR role) and are looking at someone else's record, the
    employee threshold otherwise. Reads the viewer's roles/employee record and both settings
    once, no matter how many employees are passed."""
    from frappe import get_roles

    from next_pms.permissions.capabilities import HR_ROLES, has_capability
    from next_pms.timesheet.api.employee import get_employee_from_user

    has_access = has_capability("view_others_timesheets") or HR_ROLES.intersection(get_roles())
    viewer_employee = get_employee_from_user()

    employee_days = frappe.db.get_single_value("Timesheet Settings", "allow_backdated_entries_till_employee") or 0
    manager_days = frappe.db.get_single_value("Timesheet Settings", "allow_backdated_entries_till_manager") or 0

    return {
        employee: manager_days if has_access and viewer_employee != employee else employee_days
        for employee in employees
    }


# A generous, fixed search window - realistically far wider than any configured threshold
# would ever need, so the walk below always terminates within it.
WORKING_DAY_SEARCH_DAYS = 365


def _get_non_working_days(employees: list, today_date) -> dict:
    """{employee: set of date strings} holding every holiday, weekly-off and approved/open
    leave day inside the search window, for all `employees` in one round of queries."""
    from next_pms.resource_management.api.utils.query import get_employee_leaves
    from next_pms.timesheet.api.utils import get_holiday_dates_by_employee

    if not employees:
        return {}

    search_start = add_days(today_date, -WORKING_DAY_SEARCH_DAYS)
    holidays_by_employee = get_holiday_dates_by_employee(employees, search_start, today_date)
    non_working_days = {employee: set(holidays_by_employee.get(employee, [])) for employee in employees}

    for leave in get_employee_leaves(
        employee=tuple(employees), start_date=add_days(search_start, -28), end_date=add_days(today_date, 28)
    ):
        current_date = getdate(leave.from_date)
        leave_to_date = getdate(leave.to_date)
        while current_date <= leave_to_date:
            non_working_days.setdefault(leave.employee, set()).add(str(current_date))
            current_date = add_days(current_date, 1)

    return non_working_days


def _walk_back_working_days(today_date, working_days: int, non_working_days: set):
    """Walks backward from today counting only working days until `working_days` have been
    counted; the date it stops on is the boundary - extended further back to absorb any
    holiday/leave plateau immediately preceding it. That matches the old per-submission check,
    which never penalized a date that was itself a non-working day."""
    if working_days <= 0:
        return today_date

    search_start = add_days(today_date, -WORKING_DAY_SEARCH_DAYS)
    working_days_counted = 0
    current_date = today_date
    while working_days_counted < working_days:
        current_date = add_days(current_date, -1)
        if current_date < search_start:
            break
        if str(current_date) not in non_working_days:
            working_days_counted += 1

    while True:
        previous_date = add_days(current_date, -1)
        if previous_date < search_start or str(previous_date) not in non_working_days:
            break
        current_date = previous_date

    return current_date


def validate_existing_timesheet(doc, method=None):
    """Validate the timesheet for the date range, and project. If the timesheet already exists, then throw an error."""
    existing_timesheet = frappe.db.exists(
        "Timesheet",
        {
            "employee": doc.employee,
            "start_date": doc.start_date,
            "end_date": doc.end_date,
            "parent_project": doc.parent_project,
            "docstatus": ["!=", 2],
            "name": ["!=", doc.name or ""],
        },
    )
    if existing_timesheet:
        throw(
            _("{0} already exists for the given date range.").format(
                get_link_to_form("Timesheet", existing_timesheet, existing_timesheet)
            )
            + " "
            + _how_to_log_time()
        )


def validate_approved_timesheet(doc, method=None):
    """Validate timesheet for the approved status, based on the date range of current week. If the timesheet is already approved for the current week then the employee should not be able to add any additional entries."""
    from frappe.utils import get_first_day_of_week, get_last_day_of_week

    if doc.docstatus == 1:
        return
    start_date = get_first_day_of_week(doc.start_date)
    end_date = get_last_day_of_week(start_date)
    timesheets = frappe.get_all(
        "Timesheet",
        filters={
            "employee": doc.employee,
            "start_date": ["<=", end_date],
            "end_date": [">=", start_date],
            "docstatus": ["!=", 2],
        },
        pluck="custom_weekly_approval_status",
    )
    if not timesheets:
        return
    #  Check all the time entries are approved or not.
    if all(
        weekly_status == "Approved"
        and weekly_status
        not in [
            "Not Submitted",
            "Partially Approved",
            "Rejected",
            "Partially Rejected",
            "Approval Pending",
        ]
        for weekly_status in timesheets
    ):
        throw(
            _("Your time entries for this week have already been approved, so you cannot add any additional entries.")
        )


def set_parent_project(doc):
    if doc.parent_project:
        return

    if not doc.time_logs:
        return

    doc.parent_project = doc.time_logs[0].project


def validate_self_approval(doc):
    from next_pms.timesheet.api.employee import get_employee_from_user

    if "System Manager" in frappe.get_roles():
        return
    employee = get_employee_from_user()
    if not employee:
        throw(_("Employee not found for currently logged in user."))

    if doc.employee == employee:
        throw(_("You cannot approve your own timesheets."))


def flush_cache(doc):
    import frappe
    from frappe.utils import get_date_str, get_first_day_of_week, get_last_day_of_week

    from next_pms.timesheet.utils.constant import EMP_TIMESHEET

    start_date = get_date_str(get_first_day_of_week(doc.start_date))
    end_date = get_date_str(get_last_day_of_week(doc.start_date))
    cache_key = f"{EMP_TIMESHEET}::{doc.employee}"
    week_cache_key = f"{start_date}::{end_date}"

    frappe.cache.hdel(cache_key, week_cache_key)


def publish_timesheet_update(employee, start_date, affected_projects=()):
    """Tells the users who may show `employee`'s week that it changed. `affected_projects` are
    projects the change took time off, which the week no longer names: their managers may still
    show the employee there."""
    from frappe import publish_realtime
    from frappe.utils import get_date_str

    from next_pms.permissions.scope import get_realtime_audience
    from next_pms.timesheet.api.project import get_project_timesheet_member_week
    from next_pms.timesheet.api.team import get_team_timesheet_member_week
    from next_pms.timesheet.api.timesheet import build_timesheet_data
    from next_pms.timesheet.api.utils import get_week_dates

    # The employee's own pages refetch the week; if they made the change they also get the
    # week itself, which their page merges at once.
    editor = frappe.session.user
    employee_user = frappe.db.get_value("Employee", employee, "user_id")
    if employee_user:
        publish_realtime(
            f"timesheet_update::{employee}",
            {"week_key": get_week_dates(start_date)["key"]},
            after_commit=True,
            user=employee_user,
        )
        if employee_user == editor:
            publish_realtime(
                f"timesheet_update::{employee}",
                {"message": build_timesheet_data(employee, start_date, 1)},
                after_commit=True,
                user=editor,
            )
    # Publishes one member-week, matching get_team_timesheet_data's `members` element,
    # so a listener can swap a single row. This previously sent get_compact_view_data's
    # output, which never contains the key the team page keys its merge on, making every
    # team timesheet realtime update a silent no-op.
    member = get_team_timesheet_member_week(
        employee=employee,
        start_date=get_date_str(start_date),
        by_pass_access_check=True,
    )
    # The project timesheet groups by project, so it needs the employee's whole week keyed
    # by project - a single member-week would not tell it which project rows to update, nor
    # which to remove when an entry moves off a project.
    project_member = get_project_timesheet_member_week(
        employee=employee,
        start_date=get_date_str(start_date),
        by_pass_access_check=True,
    )
    projects = [
        {"project": entry["project"], "project_name": entry["project_name"]}
        for entry in project_member["projects"].values()
    ]
    invalidation = {"employee": employee, "start_date": get_date_str(start_date)}
    audience = get_realtime_audience(
        "team_timesheet_pages", employee, {entry["project"] for entry in projects} | set(affected_projects)
    )
    # An editor who sees the whole employee gets the detailed week, so their view swaps in
    # without a round trip. Everyone else gets which week changed, with the week's projects
    # they may see, and refetches it through the checked endpoint.
    if editor in audience and audience[editor] is None:
        del audience[editor]
        publish_realtime("timesheet_info", {**invalidation, "message": member}, after_commit=True, user=editor)
        publish_realtime(
            "project_timesheet_info",
            {**invalidation, "projects": projects, "message": project_member},
            after_commit=True,
            user=editor,
        )
    for viewer, visible in sorted(audience.items()):
        publish_realtime("timesheet_info", invalidation, after_commit=True, user=viewer)
        publish_realtime(
            "project_timesheet_info",
            {
                **invalidation,
                "projects": [entry for entry in projects if visible is None or entry["project"] in visible],
            },
            after_commit=True,
            user=viewer,
        )


def _touched_projects(doc):
    """Projects `doc` had or has time on, before and after this change."""
    return {
        project
        for version in (doc, doc.get_doc_before_save())
        if version
        for project in (version.get("parent_project"), *(log.get("project") for log in version.get("time_logs") or []))
        if project
    }


def validate_start_date(doc):
    if doc.is_new():
        return
    if doc.has_value_changed("start_date") or doc.has_value_changed("end_date"):
        throw(_("You cannot change the start date or end date of the timesheet after it has been created."))
