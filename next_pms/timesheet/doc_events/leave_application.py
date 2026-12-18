# A change to any of these on an open application re-runs the pending-balance check.
BALANCE_FIELDS = ("employee", "leave_type", "from_date", "to_date", "half_day", "half_day_date")


def validate(doc, method=None):
    validate_pending_leave_balance(doc)


def validate_pending_leave_balance(doc):
    """Count other applications still pending approval against the balance.

    HRMS checks a new application only against approved leave, so a second one can claim
    days an earlier pending one already holds. It fails only at approval, and a job that
    approves leave in bulk leaves it open. Checked while the application is open and only
    when its days change, so approving or editing an application filed earlier still works.
    """
    import frappe
    from frappe import _
    from frappe.query_builder.functions import Sum
    from frappe.utils import cint, flt
    from hrms.hr.doctype.leave_application.leave_application import (
        InsufficientLeaveBalanceError,
        get_leave_allocation_records,
        get_leave_balance_on,
        is_lwp,
    )

    if doc.docstatus != 0 or doc.status != "Open" or not doc.total_leave_days or is_lwp(doc.leave_type):
        return
    if not doc.is_new() and not any(doc.has_value_changed(field) for field in BALANCE_FIELDS):
        return

    allocation = get_leave_allocation_records(doc.employee, doc.from_date, doc.leave_type).get(doc.leave_type)
    if not allocation:
        # HRMS has already refused an application without an allocation.
        return

    precision = cint(frappe.db.get_single_value("System Settings", "float_precision")) or 2
    # The balance HRMS's own check uses, which this application isn't part of yet.
    balance = flt(
        get_leave_balance_on(
            doc.employee,
            doc.leave_type,
            doc.from_date,
            doc.to_date,
            consider_all_leaves_in_the_allocation_period=True,
            for_consumption=True,
            leave_application=None if doc.is_new() else doc.name,
        ).get("leave_balance_for_consumption"),
        precision,
    )
    if balance < flt(doc.total_leave_days, precision):
        # HRMS has already refused it, or warned for a leave type that allows a negative balance.
        return

    # Serialize applications for the same employee, so two filed at once can't both count
    # the same pending days. The locking read sees what the other one committed.
    frappe.db.get_value("Employee", doc.employee, "name", for_update=True)

    leave = frappe.qb.DocType("Leave Application")
    pending = (
        frappe.qb.from_(leave)
        .select(Sum(leave.total_leave_days))
        .where(
            (leave.employee == doc.employee)
            & (leave.leave_type == doc.leave_type)
            & (leave.status == "Open")
            & (leave.docstatus == 0)
            & (leave.name != (doc.name or ""))
            & (leave.from_date <= allocation.to_date)
            & (leave.to_date >= allocation.from_date)
        )
        .for_update()
    ).run()[0][0]
    pending = flt(pending, precision)
    if balance - pending >= flt(doc.total_leave_days, precision):
        return

    def days(value):
        return f"{flt(value, precision):g}"

    if frappe.db.get_value("Leave Type", doc.leave_type, "allow_negative"):
        frappe.msgprint(
            _(
                "Warning: {0} days of Leave Type {1} are available and applications pending approval "
                "already request {2}, so approving them all takes the balance below zero."
            ).format(days(balance), frappe.bold(doc.leave_type), days(pending)),
            title=_("Warning"),
            indicator="orange",
        )
        return

    frappe.throw(
        _(
            "Insufficient leave balance for Leave Type {0}: {1} days are available and applications "
            "pending approval already request {2}."
        ).format(frappe.bold(doc.leave_type), days(balance), days(pending)),
        exc=InsufficientLeaveBalanceError,
        title=_("Insufficient Balance"),
    )


def on_update(doc, method=None):
    flush_cache(doc)
    publish_updates(doc)


def on_cancel(doc, method=None):
    flush_cache(doc)
    publish_updates(doc)


def on_trash(doc, method=None):
    flush_cache(doc)


def after_delete(doc, method=None):
    publish_updates(doc)


def publish_updates(doc):
    from frappe.utils import add_days, getdate

    from next_pms.timesheet.api.utils import get_week_dates
    from next_pms.timesheet.doc_events.timesheet import publish_timesheet_update

    week_starts = set()
    current, end = getdate(doc.from_date), getdate(doc.to_date)
    while current <= end:
        week_starts.add(get_week_dates(current)["start_date"])
        current = add_days(current, 7)
    week_starts.add(get_week_dates(end)["start_date"])

    for week_start in sorted(week_starts):
        publish_timesheet_update(doc.employee, week_start)


def flush_cache(doc):
    import frappe

    from next_pms.resource_management.api.utils.query import get_employee_leaves
    from next_pms.timesheet.utils.constant import EMP_TIMESHEET

    get_employee_leaves.clear_cache()

    frappe.cache().delete_keys(f"{EMP_TIMESHEET}::{doc.employee}")
